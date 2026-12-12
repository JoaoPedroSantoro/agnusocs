// Endereço antigo: manda tudo para o novo (agnusocs)
export default {
  fetch(req) {
    const u = new URL(req.url);
    return Response.redirect(`https://agnusocs.jphsantoro.workers.dev${u.pathname}${u.search}`, 301);
  },
};
