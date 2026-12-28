# React + Python Flask + MySQL: Three-tier Docker Compose application

## Architecture
- Frontend: React + Vite, served by Nginx on port 80.
- Backend: Python Flask REST API on internal port 5000.
- Database: MySQL 8.4 on internal port 3306 with a persistent Docker volume.
- CI/CD: GitHub Actions builds and publishes frontend/backend images to GHCR, then deploys them to EC2 using SSH and Docker Compose.

The browser calls `/api/...`; Nginx proxies those requests to Flask. MySQL is not exposed publicly.

## Repository structure
```text
react-python-mysql-three-tier/
├── backend/
│   ├── app.py
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   ├── nginx.conf
│   └── Dockerfile
├── mysql/
│   └── init.sql
├── compose.yaml
└── .github/workflows/deploy.yml
```

## A. Prepare GitHub
1. Create a GitHub repository. Use a lowercase repository name, for example `react-python-mysql-three-tier`.
2. Upload/push the contents of this project to the repository root.
3. In GitHub, open **Settings → Secrets and variables → Actions → New repository secret** and add:

| Secret | Value |
|---|---|
| `EC2_HOST` | EC2 public IPv4 address |
| `EC2_USER` | `ubuntu` for Ubuntu EC2 |
| `EC2_SSH_KEY` | Entire private key PEM content |
| `GHCR_READ_USERNAME` | Your GitHub username |
| `GHCR_READ_TOKEN` | GitHub PAT with `read:packages` permission |
| `DB_ROOT_PASSWORD` | Strong MySQL root password |
| `DB_NAME` | `student_db` |
| `DB_USER` | `student_user` |
| `DB_PASSWORD` | Strong password for the app database user |

Create the PAT from GitHub **Settings → Developer settings → Personal access tokens**. Give it `read:packages`. The workflow's built-in `GITHUB_TOKEN` publishes the images; the PAT lets EC2 pull them. Keep all secrets private.

4. In the repository, open **Settings → Actions → General** and ensure the workflow has permission to read and write packages (or use the default `GITHUB_TOKEN` package permissions if already enabled).

## B. Prepare EC2 once
Launch an Ubuntu EC2 instance. In its Security Group, allow:
- SSH TCP 22 from **your IP only**.
- HTTP TCP 80 from `0.0.0.0/0` (and `::/0` if using IPv6).

Do not open ports 5000 or 3306 to the internet.

Connect:
```bash
ssh -i your-key.pem ubuntu@EC2_PUBLIC_IP
```

Install Docker Engine and the Compose plugin on Ubuntu:
```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
sudo usermod -aG docker ubuntu
```
Log out and reconnect so the group membership refreshes. Verify:
```bash
docker --version
docker compose version
```
The deployment workflow uses `sudo docker`, so group membership is not required for the workflow itself.

## C. Push code and deploy
From your local project folder:
```bash
git init
git add .
git commit -m "Add three-tier React Flask MySQL application"
git branch -M main
git remote add origin https://github.com/YOUR_GITHUB_USERNAME/YOUR_REPOSITORY.git
git push -u origin main
```
Every push to `main` triggers the workflow. Open the repository's **Actions** tab to watch it.

When the workflow succeeds, open:
```text
http://EC2_PUBLIC_IP
```

## D. Useful EC2 checks
```bash
cd ~/three-tier-app
sudo docker compose ps
sudo docker compose logs -f
sudo docker compose logs -f backend
sudo docker compose logs -f frontend
sudo docker compose logs -f db
```
The workflow automatically updates the deployment on every push to `main`. To manually inspect the running containers, use `docker compose ps`; you do not need to manually build images on EC2.

## Important notes
- MySQL data is stored in the named volume `mysql_data`; redeployments do not delete it.
- The `mysql/init.sql` script runs only when MySQL initializes an empty data directory. Existing databases are not reinitialized on every deployment.
- GHCR packages may be private by default. The EC2 PAT must have `read:packages` access to the packages.
- For production, use a domain name and HTTPS, rotate credentials, back up the database, and restrict SSH access.
