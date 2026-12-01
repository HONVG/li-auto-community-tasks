const chinaFormatter=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'});
export function chinaDate(ms){const p=Object.fromEntries(chinaFormatter.formatToParts(new Date(ms)).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;}
export function activityPhase(r,today){return today>r.end?'expired':today<r.from?'upcoming':'active';}
export class SiteClock{
 constructor({fetcher=globalThis.fetch,wall=Date.now,tick=()=>performance.now()}={}){this.fetcher=fetcher.bind(globalThis);this.wall=wall;this.tick=tick;this.anchor=null;this.anchorTick=0;this.source='device';this.busy=false;}
 now(){return this.anchor===null?this.wall():this.anchor+Math.max(0,this.tick()-this.anchorTick);}
 today(){return chinaDate(this.now());}
 async sync(address){
  if(this.busy)return false;this.busy=true;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),4000),start=this.tick();
  try{
   const url=new URL(address);url.searchParams.set('_clock',String(this.wall()));
   const response=await this.fetcher(url.href,{method:'HEAD',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:controller.signal});
   if(!response.ok)throw Error('Clock unavailable');
   const date=Date.parse(response.headers.get('Date')),ageText=response.headers.get('Age')??'0';
   if(!Number.isFinite(date)||date<Date.UTC(2000,0,1)||date>Date.UTC(2100,0,1)||!/^\d+$/.test(ageText))throw Error('Invalid clock headers');
   const age=Number(ageText);if(!Number.isSafeInteger(age)||age>31536000)throw Error('Invalid cache age');
   const finish=this.tick();this.anchor=date+age*1000+(finish-start)/2;this.anchorTick=finish;this.source='network';return true;
  }catch{return false;}
  finally{clearTimeout(timer);this.busy=false;}
 }
}
