export const API_ORIGIN='https://api.guildwars2.com';
// The browser API uses a query token for compatibility; do not log full URLs.
export function createApi({getKey,fetchImpl=globalThis.fetch,delay=ms=>new Promise(r=>setTimeout(r,ms))}){
  async function request(p,auth=1,n=0){
    const url=new URL(p,API_ORIGIN);
    if(url.origin!==API_ORIGIN||!url.pathname.startsWith('/v2/'))throw Error('Ungültiger API-Pfad');
    url.searchParams.set('lang','de');
    url.searchParams.delete('access_token');
    if(auth)url.searchParams.set('access_token',getKey()||'');
    let x;
    try{x=await fetchImpl(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'})}catch(e){throw Error('API-Netzwerkfehler')}
    if(!x.ok){
      if(n<2&&(x.status===429||x.status>=500)){await delay(1200*(n+1));return request(p,auth,n+1)}
      throw Error(url.pathname+' → '+x.status);
    }
    return x.json();
  }
  return request;
}
