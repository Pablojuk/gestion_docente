"""Arranque del gateway compartido con configuración de aceptación aislada."""
import os
from pathlib import Path
import sys

import lab


if __name__ == "__main__":
    os.umask(0o077)
    campaign = lab.load_campaign(Path(sys.argv[1]))
    config = lab.read_status(campaign)
    key = lab.private_file(campaign.root / "keys/permit-private.pem")
    gateway = lab.load_gateway()
    gateway.DEBUG_PORT = lab.GATEWAY_PORT
    gateway.serve(config["ANON_KEY"], key, campaign.root / "ci-only-disabled")
