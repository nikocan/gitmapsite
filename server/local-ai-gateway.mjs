export function localModelEndpoint(provider, origin) {
 const defaults={ollama:'http://127.0.0.1:11434',lmstudio:'http://127.0.0.1:1234'};
 if(!Object.hasOwn(defaults,provider)) throw new Error('unsupported provider');
 const u=new URL(origin??defaults[provider]);
 if(u.protocol!=='http:'||u.hostname!=='127.0.0.1'||u.username||u.password||u.pathname!=='/'||u.search||u.hash) throw new Error('loopback origin required');
 if(u.port!==new URL(defaults[provider]).port) throw new Error('unexpected port');
 return new URL(provider==='ollama'?'/api/tags':'/v1/models',u).href;
}
