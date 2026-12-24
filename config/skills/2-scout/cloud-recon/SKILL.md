---
name: cloud-recon
description: Use when enumerating AWS, Azure, or GCP exposure from outside or with low-privilege credentials.
---

# Cloud Recon (2nd Platoon — Scout Unit)

## Public footprint
- S3/GCS/Azure blob naming: `company-{dev,prod,backup,logs}`.
- `curl -s https://<bucket>.s3.amazonaws.com/` and check `ListBucketResult`.
- Azure: `https://<account>.blob.core.windows.net/<container>?restype=container&comp=list`.
- GCP: `https://storage.googleapis.com/<bucket>`.

## AWS with credentials
```bash
aws sts get-caller-identity
aws s3 ls
aws ec2 describe-instances --region us-east-1
aws iam list-users
aws iam list-attached-user-policies --user-name <u>
```

## Azure
```bash
az account show
az resource list -o table
az keyvault list -o table
```

## GCP
```bash
gcloud auth list
gcloud projects list
gcloud storage buckets list
```

## Metadata (from a compromised host)
```bash
curl -s -H 'Metadata-Flavor: Google' http://metadata.google.internal/computeMetadata/v1/
curl -s http://169.254.169.254/latest/meta-data/
```

## Rules
Only enumerate accounts you are authorized to test. Save raw JSON. Do not
download user data; prove access with metadata/listing only.
