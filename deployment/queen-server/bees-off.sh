#!/bin/sh
# Stands where the Queen's policy program (queend) stands. Asked which bee to
# start, it always answers: none. The round still reads GitHub first, so the
# board stays fresh, and the board shows this refusal as the reason.
cat > /dev/null
echo '{"allowed":false,"chosen":null,"refusal":"bees are off on this server","skipped":[]}'
