# New Year Quest on Fly.io

On a computer with flyctl installed, open a terminal in this folder:

    fly auth login
    fly launch --copy-config --no-deploy
    fly volumes create data --size 1 --region sin
    fly deploy --ha=false

PINs are set in server.js.
If you change the app name, keep it the same in fly.toml.
Keep it to ONE machine: scores are saved in a file on the volume.

When you are done playing, `fly apps destroy <app-name>` stops any charges.
