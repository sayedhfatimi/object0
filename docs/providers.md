# Providers

This page lists the provider types a profile can use, what each one fills in for you, and how object0 talks to the endpoint.

object0 speaks the S3 API, so it works with any service that does. A profile's provider type decides three things: the endpoint and region filled in when you pick it, the hints shown beside the key fields, and whether requests use path-style addressing.

## The seven provider types

| Provider | Endpoint filled in | Region filled in | Keys |
|---|---|---|---|
| Amazon S3 | none (Amazon's own) | `us-east-1` | An IAM access key (starts with `AKIA`) and its secret. |
| Cloudflare R2 | `https://<account-id>.r2.cloudflarestorage.com` | `auto` | An R2 API token's access key ID and secret. |
| DigitalOcean Spaces | `https://<region>.digitaloceanspaces.com` | `nyc3` | A Spaces key from DigitalOcean's API settings. |
| MinIO | `http://localhost:9000` | `us-east-1` | The root user and password, or an access key. |
| Google Cloud Storage | none | `us-central1` | An HMAC key and secret from Cloud Storage's interoperability settings. |
| Backblaze B2 | `https://s3.<region>.backblazeb2.com` | `us-west-004` | An application key's ID and the key itself (`applicationKey`). |
| Custom S3-Compatible | none | `us-east-1` | Whatever your service issues. |

Replace the placeholders in angle brackets with your own values: your Cloudflare account ID for R2, and your region for Spaces and Backblaze. For Backblaze the region must match the bucket's region.

## Endpoint and region

R2, Spaces, MinIO, Backblaze and Custom show an endpoint field; enter the full URL, including `https://` or `http://`. Amazon S3 and Google Cloud Storage show no endpoint field.

A profile with no endpoint goes to Amazon S3's own endpoint for its region. That is right for Amazon S3, but it means a Google Cloud Storage profile today sends its requests to Amazon, not to `storage.googleapis.com`. To reach Google Cloud Storage, use **Custom S3-Compatible** with the endpoint `https://storage.googleapis.com` and your HMAC key.

The region is sent with every request and is part of each request's signature. If it is empty, object0 uses `us-east-1`.

## Path-style addressing

S3 can name a bucket in the host (`https://my-bucket.example.com/key`, virtual-hosted style) or in the path (`https://example.com/my-bucket/key`, path style). object0 uses path style for **MinIO** and **Custom S3-Compatible** profiles, and the SDK's default (virtual-hosted style) for every other type.

If a self-hosted or less common service fails with a host or DNS error under another type, try **Custom S3-Compatible**, which uses path style.

## The default bucket

A profile can name a default bucket. object0 uses it in two places only:

- **Test Connection** checks that bucket first and, if the key can reach it, reports one bucket; if not, it falls back to listing all buckets.
- When listing buckets fails for any reason, the profile's bucket list shows the default bucket instead of an error. That includes a key that isn't allowed to list buckets, but also a wrong endpoint, wrong keys or no network, so a broken profile can look fine until you open the bucket.

That makes it what you want for a key scoped to a single bucket, such as an R2 token limited to one bucket. It doesn't open that bucket for you when you select the profile.

## What object0 doesn't do

object0 works with the buckets your key can already see. It doesn't create or delete buckets, or change a bucket's settings (CORS, lifecycle rules, policies or versioning).

## Session tokens

A profile holds an access key ID and a secret. There is no field for a session token, so temporary credentials such as AWS STS sessions can't be entered.
