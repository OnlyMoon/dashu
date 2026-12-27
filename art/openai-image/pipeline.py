#!/usr/bin/env python3
import argparse, base64, hashlib, json, os, re, shutil, sys
from pathlib import Path
from contextlib import ExitStack
from datetime import datetime, timezone
ROOT=Path(__file__).resolve().parent
def save_json(p,obj): p.write_text(json.dumps(obj,ensure_ascii=False,indent=2),encoding="utf-8")
def load(p): return json.loads(Path(p).read_text(encoding="utf-8"))
def safe(s):
    if not re.fullmatch(r"[a-zA-Z0-9_-]+",s): raise ValueError("invalid asset id")
    return s
def main():
    a=argparse.ArgumentParser()
    a.add_argument("command",choices=["generate","import","approve","atlas"])
    a.add_argument("--mode",choices=["subscription","api"],default="subscription")
    a.add_argument("--source",type=Path)
    a.add_argument("--jobs",default=str(ROOT/"purple-fantasy.json"))
    a.add_argument("--only",action="append")
    a.add_argument("--model",default=os.getenv("OPENAI_IMAGE_MODEL","gpt-image-2.6-flare"))
    a.add_argument("--quality",default="medium",choices=["low","medium","high","xhigh","max","auto"])
    a.add_argument("--out",type=Path,required=True)
    a.add_argument("--run",type=Path)
    a.add_argument("--reference",type=Path,action="append",default=[])
    a.add_argument("--max-calls",type=int,default=1)
    a.add_argument("--dry-run",action="store_true")
    a.add_argument("--execute",action="store_true")
    args=a.parse_args()
    if args.command in ("generate","import"):
        spec=load(args.jobs); jobs=[j for j in spec["jobs"] if not args.only or j["id"] in args.only]
        if not jobs: a.error("no matching jobs")
        if args.reference and not all(p.is_file() for p in args.reference): a.error("missing reference")
        plan=[dict(j,prompt=spec["style"]+"\n"+j["prompt"]) for j in jobs]
        print(json.dumps({"model":args.model,"quality":args.quality,"calls":len(plan),"jobs":plan},ensure_ascii=False,indent=2))
        if args.dry_run or not args.execute: return
        if args.command=="generate" and args.mode=="subscription":
            args.out.mkdir(parents=True,exist_ok=True)
            for j in plan:
                folder=args.out/safe(j["id"]); folder.mkdir(exist_ok=True)
                save_json(folder/"task.json",dict(j,mode="subscription",quality=args.quality))
                (folder/"prompt.txt").write_text(j["prompt"]+"\nRequested canvas: "+j.get("size","1024x1024")+"; background: "+j.get("background","transparent"),encoding="utf-8")
            print("Tasks ready. Generate in ChatGPT or a supported Codex image tool, then import each original PNG.")
            return
        if args.command=="import":
            if len(plan)!=1 or not args.source or not args.source.is_file(): a.error("import requires exactly one --only and an existing --source")
        elif args.mode!="api": a.error("API requires explicit --mode api")
        if len(plan)>args.max_calls: a.error("increase --max-calls explicitly")
        from PIL import Image
        client=None
        if args.command=="generate":
            if not os.getenv("OPENAI_API_KEY"): a.error("OPENAI_API_KEY missing")
            from openai import OpenAI
            client=OpenAI(max_retries=0,timeout=300)
        run=args.out; run.mkdir(parents=True,exist_ok=True)
        for j in plan:
            name=safe(j["id"]); folder=run/name; folder.mkdir(exist_ok=args.command=="import")
            if (folder/"manifest.json").exists() or (folder/"source.png").exists(): raise ValueError("existing output; use a fresh run")
            kw=dict(model=args.model,prompt=j["prompt"],size=j.get("size","1024x1024"),quality=args.quality,background=j.get("background","transparent"),output_format="png",n=1)
            save_json(folder/"request.json",dict(kw,source_mode="subscription-import" if args.command=="import" else "api",references=[{"name":p.name,"sha256":hashlib.sha256(p.read_bytes()).hexdigest()} for p in args.reference]))
            if args.command=="import":
                with Image.open(args.source) as original:
                    if original.format!="PNG": raise ValueError("import original PNG")
                    original.verify()
                raw=args.source.read_bytes()
            else:
                with ExitStack() as stack:
                    if args.reference:
                        result=client.images.edit(image=[stack.enter_context(p.open("rb")) for p in args.reference],**kw)
                    else: result=client.images.generate(**kw)
                raw=base64.b64decode(result.data[0].b64_json,validate=True)
            (folder/"source.png").write_bytes(raw)
            im=Image.open(folder/"source.png").convert("RGBA")
            if kw["background"]=="transparent" and im.getchannel("A").getextrema()[0]==255: raise ValueError("missing alpha; review source")
            cols,rows=j.get("grid",[1,1]); names=j.get("names",[name])
            if len(names)>cols*rows: raise ValueError("grid capacity")
            assets=[]
            for i,n in enumerate(names):
                x,y=i%cols,i//cols
                cell=im.crop((round(x*im.width/cols),round(y*im.height/rows),round((x+1)*im.width/cols),round((y+1)*im.height/rows)))
                if cell.getchannel("A").getbbox() is None: raise ValueError("empty cell "+n)
                if j.get("target"):
                    from PIL import ImageOps
                    cell=ImageOps.contain(cell,tuple(j["target"]),Image.Resampling.LANCZOS)
                    canvas=Image.new("RGBA",tuple(j["target"]));canvas.alpha_composite(cell,((canvas.width-cell.width)//2,(canvas.height-cell.height)//2));cell=canvas
                file=safe(n)+".png";cell.save(folder/file);assets.append({"file":file,"size":list(cell.size),"sha256":hashlib.sha256((folder/file).read_bytes()).hexdigest(),"anchor":[0.5,0.5],"blend":j.get("blend","normal")})
            save_json(folder/"manifest.json",{"id":name,"status":"pending_review","model":args.model if args.command=="generate" else "subscription-import-unverified","created":datetime.now(timezone.utc).isoformat(),"assets":assets})
    elif args.command=="approve":
        if not args.run: a.error("--run required (one job folder)")
        m=load(args.run/"manifest.json")
        if not args.execute or args.dry_run: print(json.dumps(m,ensure_ascii=False));return
        dest=args.out/safe(m["id"]);dest.mkdir(parents=True,exist_ok=False)
        for item in m["assets"]:
            f=args.run/(safe(Path(item["file"]).stem)+".png")
            if hashlib.sha256(f.read_bytes()).hexdigest()!=item["sha256"]: raise ValueError("hash mismatch")
            shutil.copy2(f,dest/f.name)
        m["status"]="approved";save_json(dest/"manifest.json",m)
    else:
        if not args.run: a.error("--run required (approved job folder)")
        from PIL import Image
        m=load(args.run/"manifest.json")
        if m["status"]!="approved": raise ValueError("approve first")
        images=[Image.open(args.run/x["file"]).convert("RGBA") for x in m["assets"]]
        if not images: raise ValueError("empty atlas")
        w=sum(i.width+4 for i in images);h=max(i.height for i in images)+4
        if w>8192 or h>8192: raise ValueError("atlas too large; split job")
        if args.dry_run or not args.execute: print(w,h);return
        args.out.mkdir(parents=True,exist_ok=True)
        atlas=Image.new("RGBA",(w,h));x=2;frames={}
        for item,im in zip(m["assets"],images):
            atlas.alpha_composite(im,(x,2));frames[item["file"]]={"x":x,"y":2,"w":im.width,"h":im.height};x+=im.width+4
        atlas.save(args.out/"atlas.png");save_json(args.out/"atlas.json",{"frames":frames,"image":"atlas.png"})
if __name__=="__main__": main()
