# Create a local demo workspace

[Return to setup](../README.md#run-locally)

Complete the [local installation](../README.md#run-locally) first. Both scripts use `tsx`, so keep development dependencies installed.

The scripts read **process environment variables**. They do not load `server/.env` automatically. Confirm that the URI you enter points to the same dedicated development database as the app.

From the repository root, open a temporary terminal. Use a new administrator email and a unique password of at least 12 characters and at most 72 UTF-8 bytes. The examples prompt for private values so they stay out of command history.

## Windows PowerShell

```powershell
$env:MONGODB_URI = [System.Net.NetworkCredential]::new('', (Read-Host 'Development MongoDB URI' -AsSecureString)).Password
$env:ADMIN_NAME = 'Lab Admin'
$env:ADMIN_EMAIL = Read-Host 'Local admin email'
$env:ADMIN_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Local admin password' -AsSecureString)).Password
npm run create-admin -w server
Remove-Item Env:ADMIN_PASSWORD
```

After the account is created, seed the catalogue.

```powershell
npm run seed:resources
Remove-Item Env:MONGODB_URI, Env:ADMIN_NAME, Env:ADMIN_EMAIL
```

## macOS or Linux (Bash)

```bash
read -rsp 'Development MongoDB URI: ' MONGODB_URI
echo
export MONGODB_URI
export ADMIN_NAME='Lab Admin'
read -rp 'Local admin email: ' ADMIN_EMAIL
export ADMIN_EMAIL
read -rsp 'Local admin password: ' ADMIN_PASSWORD
echo
export ADMIN_PASSWORD
npm run create-admin -w server
unset ADMIN_PASSWORD
```

After the account is created, seed the catalogue.

```bash
npm run seed:resources
unset MONGODB_URI ADMIN_NAME ADMIN_EMAIL
```

If you already have an administrator, set only `MONGODB_URI` and `ADMIN_EMAIL` and run the seed command. A fresh seed adds eight resources, including one under maintenance. Rerunning it skips existing examples. Neither script promotes an existing member or resets an existing password.

Close the temporary terminal when finished. Run `npm run dev` from the project root. Sign in as the administrator to manage resources. Register a separate member account to book them.
