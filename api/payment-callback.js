import querystring from 'querystring';

export default async function handler(req, res) {
  if (req.method !== 'POST' && req.method !== 'GET') {
    return res.status(405).json({ message: 'Method Not Allowed' });
  }

  try {
    let body = req.body || {};

    if (typeof body === 'string') {
      body = querystring.parse(body);
    } else if (Buffer.isBuffer(body)) {
      body = querystring.parse(body.toString('utf-8'));
    }

    const query = req.query || {};
    const adId = body.udf1 || query.adId || body.txnid || 'NONE';
    const status = String(body.status || query.status || '').toLowerCase();
    const isSuccess = status === 'success' || body.unmappedstatus === 'SUCCESS';

    const redirectUrl = isSuccess
      ? `/payment-success?udf1=${encodeURIComponent(adId)}`
      : `/my-ads?status=failed`;

    res.writeHead(302, { Location: redirectUrl });
    return res.end();
  } catch (error) {
    console.error("Callback Processing Error:", error);
    res.writeHead(302, { Location: '/my-ads' });
    return res.end();
  }
}
