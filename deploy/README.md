# Running the bot on any server

Needs: Ubuntu 24.04, x86-64 with AVX2 and BMI2, 2 vCPUs, 2 GB of RAM (4 is comfortable), SSH. Nothing here depends on
the provider. The bot only makes outgoing connections, so it needs no domain and no open port besides SSH.

| File | What it does |
|---|---|
| `harden.sh` | firewall, automatic security updates, SSH by key only |
| `install.sh TAG` | installs or updates the bot; safe to run again |
| `env.example` | every setting; becomes `/etc/hemorook/env`, which also holds the token |
| `cloud-init.yaml` | the first two on first boot, where the provider takes user data |
| `move.sh OLD NEW` | moves the bot between servers without ever running it twice |

## Install

With cloud-init: paste `cloud-init.yaml` as user data and pick your SSH key. Without it, over SSH:

    git clone --branch v0.6.0 https://github.com/Facug03/hemorook && cd hemorook
    sudo deploy/harden.sh           # then check that a second SSH session still opens
    sudo deploy/install.sh v0.6.0

Then put the token in, in an editor on the server, and start:

    sudoedit /etc/hemorook/env
    sudo systemctl enable --now hemorook
    journalctl -fu hemorook         # "awaiting challenges"

The Lichess account must already be a BOT account. That upgrade cannot be undone, so no script does it.

- **Update:** `git fetch --tags && git checkout TAG && sudo deploy/install.sh TAG`.
- **Settings:** edit `/etc/hemorook/env`, then run `install.sh` again with the same tag.
- **Stop:** `sudo systemctl stop hemorook` lets the current game finish, for up to 30 minutes.
- **Reboots:** kernel updates need one, and Ubuntu does not do it alone. When `/var/run/reboot-required` exists:
  `sudo systemctl stop hemorook && sudo reboot`.

## Move to another server

1. Create the new server and install as above, up to but not including the token.
2. From your machine, with SSH access to both: `deploy/move.sh USER@OLD USER@NEW`.
3. Keep the old server, stopped, for a few days. To go back: `deploy/move.sh USER@NEW USER@OLD`.

The script stops the old bot, checks that it stopped, copies the token, starts the new one and waits for it to connect.
If it does not connect, the old one is started again, but only once the new one is confirmed down. The token is the only
state: games and rating live on Lichess, and everything else is reinstalled.

**If the old server is unreachable**, nothing can prove that its bot is stopped. Revoke its token on Lichess first
(account preferences, API access tokens), create another one and put it on the new server.

If the website is on the server too, see [web/deploy](../web/deploy/README.md) for the DNS half.

## What still ties you to a provider

IP address, billing, snapshots and backups (not portable; not needed, a server is rebuilt from this folder), the
provider's own firewall, and the CPU: speed changes between providers, and `install.sh` refuses one without AVX2/BMI2.

## Why no Terraform, Ansible or containers

There is one server and one program. OpenTofu would describe the server in each provider's own vocabulary, which is
the part that is not portable. Ansible would replace two short scripts with a dependency. A container adds a runtime
to update around a single static service. Worth revisiting with several servers.
