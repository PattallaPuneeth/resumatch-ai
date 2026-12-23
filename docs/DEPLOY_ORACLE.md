# Deploy on Oracle Cloud's free server

One free Oracle Cloud server runs the whole app in Docker: website, API, ML workers, PostgreSQL, Redis
and file storage. (Oracle Cloud is only the rented computer. The database stays PostgreSQL.)

Only the website and the signed file links are public, both over HTTPS. Everything else stays inside Docker.

## 1. Create the account and server (owner)

1. Sign up at oracle.com/cloud/free. Pick the **home region** carefully: free servers only work there and it
   cannot be changed later. A card is normally asked for to verify you. **Do not upgrade to Pay As You Go.**
2. Compute > Instances > Create instance:
   - Image: **Canonical Ubuntu 24.04** (the aarch64 / Arm build)
   - Shape: Ampere, **VM.Standard.A1.Flex, 2 OCPUs, 6 GB memory**. It must show "Always Free-eligible".
   - Boot volume: **100 GB** (the free limit is 200 GB in total)
   - Assign a public IPv4 address, and save the private SSH key it offers. You cannot download it again.
   - "Out of host capacity" means no free server is available right now. Try again later or in another
     availability domain.
3. Networking > your virtual cloud network > Security list > Add ingress rules: source `0.0.0.0/0`, TCP,
   destination ports `80` and `443`. Do not open any other port.

Why 6 GB and not 12: Oracle may take back a server whose CPU, network and memory use all stay under 20% for
7 days. The app uses about 1.7 GB when quiet, which is more than 20% of 6 GB but less than 20% of 12 GB.

## 2. Get the free web address (owner)

At duckdns.org, sign in, create a name and set its IP to the server's public IP. Names under it, such as
`files.yourname.duckdns.org`, point to the same server automatically.

## 3. Prepare the server

```bash
ssh -i your-key.key ubuntu@SERVER_IP
git clone YOUR_REPOSITORY_URL resumatch && cd resumatch
sudo scripts/prod/setup-server.sh      # Docker, swap, web ports, security updates
exit                                   # then log in again, so Docker works without sudo
```

## 4. Settings and first deploy

```bash
cd resumatch
scripts/prod/init-env.sh yourname.duckdns.org   # makes random passwords in .env.production
nano .env.production                            # paste your Groq key after GROQ_API_KEY=
scripts/prod/deploy.sh
```

The first build is slow, because it downloads PyTorch and the ML models. It ends with `Deployed <version>`.
Keep a private copy of `.env.production`. Never commit it or send it to anyone.

## 5. Daily backup, with a copy off the server

Run `crontab -e` on the server and add this line (20:30 UTC is 2:00 AM IST):

```
30 20 * * * cd $HOME/resumatch && scripts/prod/backup.sh >> $HOME/backup.log 2>&1
```

The newest 7 backups stay in `~/resumatch-backups`. A backup on the same server is lost with the server, so
copy them to your laptop regularly (PowerShell):

```powershell
scp -i your-key.key "ubuntu@SERVER_IP:resumatch-backups/*.tar.gz" C:\resumatch-backups\
```

Backups contain people's resumes. Keep them private, and delete old copies: a deleted account stays in a
backup until that backup is removed.

## 6. Everyday commands

| Task | Command |
| :--- | :--- |
| Update to the newest code (backs up first) | `git pull && scripts/prod/deploy.sh` |
| Go back to the previous version | `scripts/prod/rollback.sh` |
| Back up now | `scripts/prod/backup.sh` |
| Put a backup back (replaces all current data) | `scripts/prod/restore.sh ~/resumatch-backups/FILE.tar.gz` |
| Container status | `docker ps` |
| Logs of one part | `docker logs --tail 100 resumatch-ml-worker-1` |

Rollback changes the code, not the database. If an update damaged data, restore the backup it made.

To move to a new server, do steps 1 to 4 there, then restore the newest backup.

## 7. Uptime alert

In a free uptime monitor, watch `https://yourname.duckdns.org/api/backend/health`. It fails when the website,
API, database, Redis or file storage is down. It does not notice a stuck ML worker or a full disk, so check
`docker ps` and `df -h` now and then.

## 8. Check after the first deploy

- Upload a text PDF, a DOCX, a scanned PDF and a broken file.
- Run one match and read the AI explanation.
- Delete a test account and confirm you cannot sign in with it.
- Fill in what is still open in `docs/PRIVACY_AND_TERMS_DRAFT.md` before inviting people.

## Limits to know

- Every new account has the `unlimited` plan, and all users share your one Groq key. When its free limit is
  reached, AI explanations stop until it resets.
- Gemini and OpenRouter keys are ignored in production. Gemini's free terms say submitted text may be used and
  read by reviewers, and ask you not to send personal information.
- Without `FIRECRAWL_API_KEY`, job suggestions show sample jobs, marked "Sample data".
