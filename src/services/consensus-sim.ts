// A teaching model of leader election and two thirds voting.
// It does not talk to the network and does not copy Xandeum's own protocol.

export interface SimNode {
  id: string;
  x: number;
  y: number;
  status: 'active' | 'failed';
  isLeader: boolean;
  /** Vote in the last round, null when the node did not take part. */
  vote: boolean | null;
  failedRounds: number;
  connections: string[];
}

export interface SimRound {
  round: number;
  leader: string;
  yes: number;
  needed: number;
  committed: boolean;
}

/** Votes needed out of all nodes, failed ones included. */
export const quorum = (total: number) => Math.floor((total * 2) / 3) + 1;

const RECOVERY_ROUNDS = 2;

export function createSimulation(ids: string[]): SimNode[] {
  return ids.map((id, index) => {
    const angle = (index / ids.length) * 2 * Math.PI;
    return {
      id,
      x: 150 + 120 * Math.cos(angle),
      y: 150 + 120 * Math.sin(angle),
      status: 'active',
      isLeader: index === 0,
      vote: null,
      failedRounds: 0,
      connections: [1, 2, 3].filter((j) => j < ids.length).map((j) => ids[(index + j) % ids.length]),
    };
  });
}

/** Play one round: nodes fail or recover, a leader is chosen, everyone votes. */
export function playRound(
  previous: SimNode[],
  round: number,
  failurePercent: number,
  random: () => number = Math.random,
): { nodes: SimNode[]; result: SimRound } {
  const nodes = previous.map((node) => ({ ...node, vote: null }) as SimNode);

  for (const node of nodes) {
    if (node.status === 'failed') {
      node.failedRounds++;
      if (node.failedRounds > RECOVERY_ROUNDS) {
        node.status = 'active';
        node.failedRounds = 0;
      }
    } else if (random() < failurePercent / 100) {
      node.status = 'failed';
      node.isLeader = false;
    }
  }

  const active = nodes.filter((node) => node.status === 'active');
  if (active.length > 0 && !active.some((node) => node.isLeader)) {
    active[Math.floor(random() * active.length)].isLeader = true;
  }
  const leader = active.find((node) => node.isLeader);

  // The leader backs its own proposal. Others agree nine times out of ten.
  if (leader) for (const node of active) node.vote = node === leader || random() < 0.9;

  const yes = active.filter((node) => node.vote).length;
  const needed = quorum(nodes.length);
  const committed = Boolean(leader) && yes >= needed;
  const result = { round, leader: leader?.id ?? 'none', yes, needed, committed };

  // A leader that fails to reach agreement steps down
  if (!committed && leader && active.length > 1) {
    leader.isLeader = false;
    const others = active.filter((node) => node !== leader);
    others[Math.floor(random() * others.length)].isLeader = true;
  }
  return { nodes, result };
}
