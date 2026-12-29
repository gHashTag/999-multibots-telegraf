L=~/mnt/playra/Downloads/t27-release-11/app.log; for i in $(seq 1 82); do grep -q "APP EXIT" $L && break; sleep 2; done; tail -30 $L
