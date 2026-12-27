p='src/sw.js'; s=open(p).read()
old="return (await cache.match(file, { ignoreSearch: true })) ?? fetch(e.request);"
assert old in s
open(p,'w').write(s.replace(old,"""const saved = await cache.match(file, { ignoreSearch: true });
    if (!saved) return fetch(e.request);
    const headers = new Headers(saved.headers);
    headers.set('cache-control', 'no-cache');
    return new Response(saved.body, { status: saved.status, statusText: saved.statusText, headers });"""))
