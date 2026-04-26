import { AwsClient } from "aws4fetch";

export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Content-Type": "application/json",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return new Response(JSON.stringify({ error: "Method not allowed" }), {
        status: 405,
        headers: corsHeaders,
      });
    }

    try {
      const { fileName, contentType } = await request.json();

      if (!fileName) {
        return new Response(JSON.stringify({ error: "Missing fileName" }), {
          status: 400,
          headers: corsHeaders,
        });
      }

      const safeName = String(fileName).replace(/[^a-zA-Z0-9._-]/g, "_");
      const objectKey = `${crypto.randomUUID()}-${safeName}`;

      const client = new AwsClient({
        accessKeyId: env.R2_ACCESS_KEY_ID,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY,
        service: "s3",
        region: "auto",
      });

      const url = new URL(
        `https://${env.CLOUDFLARE_ACCOUNT_ID}.r2.cloudflarestorage.com/onearmhangs-videos/${objectKey}`
      );
      url.searchParams.set("X-Amz-Expires", "900");

      const signedRequest = await client.sign(
        new Request(url.toString(), {
          method: "PUT",
          headers: {
            "Content-Type": contentType || "video/mp4",
          },
        }),
        { aws: { signQuery: true } }
      );

      const publicUrl = `${env.PUBLIC_BUCKET_BASE_URL}/${objectKey}`;

      return new Response(
        JSON.stringify({
          uploadUrl: signedRequest.url,
          objectKey,
          publicUrl,
        }),
        { headers: corsHeaders }
      );
    } catch (error) {
      return new Response(
        JSON.stringify({
          error: error instanceof Error ? error.message : "Unknown error",
        }),
        {
          status: 500,
          headers: corsHeaders,
        }
      );
    }
  },
};
