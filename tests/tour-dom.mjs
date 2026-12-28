import assert from 'node:assert/strict'

// Model the subset of DOM/GL used by the controls. Geometry is checked separately
// with the software rasterizer. This does not need a browser or package downloads.
export function tourElement(Element){
  const draws=[]
  const ctx={save(){},restore(){},fillRect(){},fillText(){},scale(){},translate(){},drawImage(){},
    measureText:()=>({width:320,actualBoundingBoxAscent:70,actualBoundingBoxDescent:4})}
  const gl=new Proxy({
    getShaderParameter:()=>true,getProgramParameter:()=>true,drawArrays(mode,start,count){assert.ok(count>=0&&count%3===0)},
    clear(){draws.push(true)},uniform3fv(n,vals){assert.ok(vals.every(Number.isFinite))}
  },{get:(obj,k)=>obj[k]??(()=>({}))})
  const matches=(node,part)=>{
    if(part==='[data-desk]')return 'desk' in node.dataset
    if(part==='.mtAction:not(:disabled)')return node.className==='mtAction'&&!node.disabled
    if(part==='[aria-pressed=true]')return node.attrs['aria-pressed']==='true'
    return part.startsWith('.')?node.className.split(' ').includes(part.slice(1)):node.tag===part
  }
  class TourElement extends Element{
    constructor(tag){
      super(tag)
      this.className='';this.clientWidth=1366;this.clientHeight=768
      this.style.setProperty=(k,v)=>{this.style[k]=v}
      this.classList={add(){},remove(){},toggle(){}}
    }
    append(...nodes){for(const n of nodes)if(typeof n==='object')n.parentNode=this;super.append(...nodes)}
    focus(){}
    scrollTo(){}
    getContext(kind){return kind==='webgl'?gl:ctx}
    set innerHTML(markup){
      const stack=[this]
      for(const [token,tag,attrs] of markup.matchAll(/<(\/?[a-z0-9]+)([^>]*)>/gi)){
        if(tag.startsWith('/')){stack.pop();continue}
        const el=new TourElement(tag)
        el.hidden=/\bhidden\b/.test(attrs)
        for(const [,k,v] of attrs.matchAll(/([\w-]+)="([^"]*)"/g)){
          if(k==='class')el.className=v
          else if(k.startsWith('data-'))el.dataset[k.slice(5)]=v
          else el.setAttribute(k,v)
        }
        stack.at(-1).append(el)
        if(!token.endsWith('/>'))stack.push(el)
      }
      assert.equal(stack.length,1)
    }
    querySelectorAll(selector){
      return selector.split(' ').reduce((nodes,s)=>nodes.flatMap(n=>n.nodes.slice(1).filter(k=>matches(k,s))),[this])
    }
    querySelector(selector){return this.querySelectorAll(selector)[0]}
  }
  return {root:new TourElement('div'),makeElement:tag=>new TourElement(tag),draws}
}
