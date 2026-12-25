// File duoi /assets/ khong ton tai phai tra 404 that.
// Truoc day may chu tra trang HTML chinh (200) kem giu dem mot nam
// (/assets/* trong public/_headers), lam trinh duyet giu nham HTML
// duoi dia chi file dinh dang/script va vo bo cuc toan trang.
export async function onRequest(context) {
  const response = await context.next();
  const type = response.headers.get('content-type') || '';
  if (type.includes('text/html')) {
    return new Response('Khong tim thay tep.', {
      status: 404,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': 'no-store, max-age=0',
      },
    });
  }
  return response;
}
