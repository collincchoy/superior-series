import { describe, it, expect } from "vitest";
import { createInitialState, applyAction } from "../../lib/catan/game.js";
import { buildGraph } from "../../lib/catan/board.js";
import type {
  GameState,
  HexId,
  PlayerId,
  ProgressCardName,
  VertexId,
  EdgeId,
  Hex,
} from "../../lib/catan/types.js";

const graph = buildGraph();

function card(name: ProgressCardName) {
  return { name, track: "science" as const, isVP: false };
}

function baseState(cards: ProgressCardName[] = []): GameState {
  const s = createInitialState([
    { id: "p1", name: "Ann", color: "#e74c3c", isBot: false },
    { id: "p2", name: "Bob", color: "#3498db", isBot: false },
    { id: "p3", name: "Cat", color: "#f39c12", isBot: false },
  ]);
  return {
    ...s,
    phase: "ACTION",
    currentPlayerId: "p1",
    players: {
      ...s.players,
      p1: { ...s.players.p1!, progressCards: cards.map(card) },
    },
  };
}

function hexLabel(hex: Hex): string {
  return `${hex.terrain} ${hex.number}`;
}

function numberedHexes(s: GameState, allowed: (n: number) => boolean): HexId[] {
  return (Object.keys(s.board.hexes) as HexId[]).filter((h) => {
    const n = s.board.hexes[h]!.number;
    return n !== null && n !== undefined && allowed(n);
  });
}

function lastLines(before: GameState, after: GameState): string[] {
  return after.log.slice(before.log.length);
}

function setVertex(s: GameState, vid: VertexId, v: GameState["board"]["vertices"][VertexId]): GameState {
  return { ...s, board: { ...s.board, vertices: { ...s.board.vertices, [vid]: v } } };
}

function setKnight(
  s: GameState,
  vid: VertexId,
  playerId: PlayerId,
  strength: 1 | 2 | 3,
  active = false,
): GameState {
  return {
    ...s,
    board: { ...s.board, knights: { ...s.board.knights, [vid]: { playerId, strength, active } } },
  };
}

function setRoad(s: GameState, eid: EdgeId, playerId: PlayerId): GameState {
  return { ...s, board: { ...s.board, edges: { ...s.board.edges, [eid]: { playerId } } } };
}

describe("progress card log details", () => {
  it("Invention logs which number tokens were swapped", () => {
    const s = baseState(["Invention"]);
    const [a, b] = numberedHexes(s, (n) => ![2, 6, 8, 12].includes(n));
    const hexA = s.board.hexes[a!]!;
    const hexB = s.board.hexes[b!]!;
    const next = applyAction(s, {
      type: "PLAY_PROGRESS",
      pid: "p1",
      card: "Invention",
      params: { hid1: a, hid2: b },
    });
    expect(lastLines(s, next)).toContain(
      `Ann swapped the number tokens on ${hexLabel(hexA)} and ${hexLabel(hexB)}.`,
    );
  });

  it("Merchant logs where the merchant went", () => {
    let s = baseState(["Merchant"]);
    const hid = numberedHexes(s, () => true)[0]!;
    s = setVertex(s, graph.verticesOfHex[hid]![0]!, {
      type: "settlement",
      playerId: "p1",
    });
    const next = applyAction(s, {
      type: "PLAY_PROGRESS",
      pid: "p1",
      card: "Merchant",
      params: { hid },
    });
    expect(lastLines(s, next)).toContain(
      `Ann placed the merchant on ${hexLabel(s.board.hexes[hid]!)}.`,
    );
  });

  it("Engineering logs the free city wall", () => {
    let s = baseState(["Engineering"]);
    const vid = Object.keys(graph.vertices)[0] as VertexId;
    s = setVertex(s, vid, { type: "city", playerId: "p1", hasWall: false, metropolis: null });
    const next = applyAction(s, {
      type: "PLAY_PROGRESS",
      pid: "p1",
      card: "Engineering",
      params: { vid },
    });
    expect(lastLines(s, next)).toContain("Ann built a free city wall.");
  });

  it("Taxation logs the robber hex and who was robbed", () => {
    let s = baseState(["Taxation"]);
    s = { ...s, barbarian: { ...s.barbarian, robberActive: true } };
    const hid = numberedHexes(s, () => true)[0]!;
    const verts = graph.verticesOfHex[hid]!;
    s = setVertex(s, verts[0]!, { type: "settlement", playerId: "p2" });
    s = {
      ...s,
      players: {
        ...s.players,
        p2: { ...s.players.p2!, resources: { ...s.players.p2!.resources, ore: 1 } },
      },
    };
    const next = applyAction(s, {
      type: "PLAY_PROGRESS",
      pid: "p1",
      card: "Taxation",
      params: { hid },
    });
    expect(lastLines(s, next)).toContain(
      `Ann moved the robber to ${hexLabel(s.board.hexes[hid]!)} and stole from Bob.`,
    );
  });

  it("Diplomacy logs whose road was removed", () => {
    let s = baseState(["Diplomacy"]);
    const eid = Object.keys(graph.edges)[0] as EdgeId;
    s = setRoad(s, eid, "p2");
    const next = applyAction(s, {
      type: "PLAY_PROGRESS",
      pid: "p1",
      card: "Diplomacy",
      params: { eid },
    });
    expect(lastLines(s, next)).toContain("Ann removed Bob's road.");
  });

  it("Diplomacy on your own road says it can be placed again", () => {
    let s = baseState(["Diplomacy"]);
    const eid = Object.keys(graph.edges)[0] as EdgeId;
    s = setRoad(s, eid, "p1");
    const next = applyAction(s, {
      type: "PLAY_PROGRESS",
      pid: "p1",
      card: "Diplomacy",
      params: { eid },
    });
    expect(lastLines(s, next)).toContain("Ann picked up their own road to place again.");
  });

  it("Intrigue logs the displaced knight and the response", () => {
    let s = baseState(["Intrigue"]);
    const vid = Object.keys(graph.vertices)[10] as VertexId;
    s = setRoad(s, graph.edgesOfVertex[vid]![0]!, "p1");
    s = setKnight(s, vid, "p2", 2, true);
    const played = applyAction(s, {
      type: "PLAY_PROGRESS",
      pid: "p1",
      card: "Intrigue",
      params: { vid },
    });
    expect(lastLines(s, played)).toContain("Ann displaced Bob's strong knight.");

    const removed = applyAction(played, { type: "DISPLACED_MOVE", pid: "p2", from: vid, to: null });
    expect(lastLines(played, removed)).toContain(
      "Bob's displaced knight went back to their supply.",
    );
  });

  it("Treason logs each step", () => {
    let s = baseState(["Treason"]);
    const all = Object.keys(graph.vertices) as VertexId[];
    const theirs = all[50]!;
    s = setKnight(s, theirs, "p2", 2, true);
    s = {
      ...s,
      players: {
        ...s.players,
        p1: { ...s.players.p1!, supply: { ...s.players.p1!.supply, knights: { 1: 1, 2: 1, 3: 0 } } },
      },
    };
    const played = applyAction(s, {
      type: "PLAY_PROGRESS",
      pid: "p1",
      card: "Treason",
      params: { targetPid: "p2" },
    });
    expect(lastLines(s, played)).toContain("Ann targeted Bob's knights.");

    const removed = applyAction(played, {
      type: "PROGRESS_TREASON_OPPONENT_REMOVE_KNIGHT",
      pid: "p2",
      vid: theirs,
    });
    expect(lastLines(played, removed)).toContain("Bob removed their strong knight.");

    const skipped = applyAction(removed, { type: "PROGRESS_SKIP_TREASON", pid: "p1" });
    expect(lastLines(removed, skipped)).toContain("Ann chose not to place a knight.");
  });

  it("Espionage logs the target and the steal without revealing the card", () => {
    let s = baseState(["Espionage"]);
    s = {
      ...s,
      players: { ...s.players, p2: { ...s.players.p2!, progressCards: [card("Crane")] } },
    };
    const played = applyAction(s, {
      type: "PLAY_PROGRESS",
      pid: "p1",
      card: "Espionage",
      params: { targetPid: "p2" },
    });
    expect(lastLines(s, played)).toContain("Ann looked at Bob's progress cards.");
    const stole = applyAction(played, { type: "PROGRESS_ESPIONAGE_STEAL", pid: "p1", cardIndex: 0 });
    const lines = lastLines(s, stole);
    expect(lines).toContain("Ann stole a progress card from Bob.");
    expect(lines.join(" ")).not.toContain("Crane");
  });

  it("Guild Dues logs what was taken and from whom", () => {
    let s = baseState(["GuildDues"]);
    s = {
      ...s,
      players: {
        ...s.players,
        p2: { ...s.players.p2!, vpTokens: 3, resources: { ...s.players.p2!.resources, ore: 2, cloth: 1 } },
      },
    };
    const next = applyAction(s, {
      type: "PLAY_PROGRESS",
      pid: "p1",
      card: "GuildDues",
      params: { targetPid: "p2", takeCards: { ore: 1, cloth: 1 } },
    });
    expect(lastLines(s, next)).toContain(
      "Ann took 2 cards from Bob. [{delta}|kind=ore&amount=1] [{delta}|kind=cloth&amount=1]",
    );
  });

  it("Commercial Harbor logs the offer and each response", () => {
    let s = baseState(["CommercialHarbor"]);
    s = {
      ...s,
      players: {
        ...s.players,
        p1: { ...s.players.p1!, resources: { ...s.players.p1!.resources, wool: 2 } },
        p2: { ...s.players.p2!, resources: { ...s.players.p2!.resources, coin: 1 } },
      },
    };
    const played = applyAction(s, {
      type: "PLAY_PROGRESS",
      pid: "p1",
      card: "CommercialHarbor",
      params: { resource: "wool" },
    });
    expect(lastLines(s, played)).toContain("Ann offered wool for a commodity from each opponent.");

    const gave = applyAction(played, {
      type: "PROGRESS_RESPOND_COMMERCIAL_HARBOR",
      pid: "p2",
      commodity: "coin",
    });
    expect(lastLines(played, gave)).toContain("Bob gave Ann coin for wool.");

    const none = applyAction(gave, {
      type: "PROGRESS_RESPOND_COMMERCIAL_HARBOR",
      pid: "p3",
    });
    expect(lastLines(gave, none)).toContain("Cat had no commodity to give.");
  });

  it("Sabotage logs how many cards each player discarded", () => {
    let s = baseState(["Sabotage"]);
    s = {
      ...s,
      players: {
        ...s.players,
        p2: { ...s.players.p2!, resources: { ...s.players.p2!.resources, ore: 5 } },
      },
    };
    const next = applyAction(s, { type: "PLAY_PROGRESS", pid: "p1", card: "Sabotage" });
    expect(lastLines(s, next)).toContain("Bob discarded 2 cards.");
  });

  it("Merchant Fleet logs the chosen card type", () => {
    const s = baseState(["MerchantFleet"]);
    const next = applyAction(s, {
      type: "PLAY_PROGRESS",
      pid: "p1",
      card: "MerchantFleet",
      params: { cardType: "wool" },
    });
    expect(lastLines(s, next)).toContain("Ann can trade wool 2:1 this turn.");
  });

  it("Crane logs the discount", () => {
    const s = baseState(["Crane"]);
    const next = applyAction(s, { type: "PLAY_PROGRESS", pid: "p1", card: "Crane" });
    expect(lastLines(s, next)).toContain(
      "Ann's next city improvement costs 1 less commodity.",
    );
  });

  it("Encouragement logs how many knights were activated", () => {
    let s = baseState(["Encouragement"]);
    const all = Object.keys(graph.vertices) as VertexId[];
    s = setKnight(s, all[0]!, "p1", 1, false);
    s = setKnight(s, all[20]!, "p1", 2, false);
    const next = applyAction(s, { type: "PLAY_PROGRESS", pid: "p1", card: "Encouragement" });
    expect(lastLines(s, next)).toContain("Ann activated 2 knights.");
  });

  it("Road Building logs each free road and a skip", () => {
    const s = baseState(["RoadBuilding"]);
    const played = applyAction(s, { type: "PLAY_PROGRESS", pid: "p1", card: "RoadBuilding" });
    const eid = Object.keys(graph.edges)[0] as EdgeId;
    const built = applyAction(played, { type: "PROGRESS_PLACE_FREE_ROAD", pid: "p1", eid });
    expect(lastLines(played, built)).toContain("Ann built a free road.");
    const skipped = applyAction(built, { type: "PROGRESS_SKIP_FREE_ROADS", pid: "p1" });
    expect(lastLines(built, skipped)).toContain("Ann skipped their remaining free road.");
  });

  it("Smithing logs each free promotion", () => {
    let s = baseState(["Smithing"]);
    const vid = Object.keys(graph.vertices)[0] as VertexId;
    s = setKnight(s, vid, "p1", 1);
    const played = applyAction(s, { type: "PLAY_PROGRESS", pid: "p1", card: "Smithing" });
    const promoted = applyAction(played, { type: "PROGRESS_PROMOTE_FREE_KNIGHT", pid: "p1", vid });
    expect(lastLines(played, promoted)).toContain("Ann promoted a knight to strong for free.");
  });
});

describe("knight action log details", () => {
  it("displacing a knight logs it, and the displaced move is logged", () => {
    let s = baseState();
    const all = Object.keys(graph.vertices) as VertexId[];
    const from = all[0]!;
    const target = graph.adjacentVertices[from]![0]!;
    s = setKnight(s, from, "p1", 3, true);
    s = setKnight(s, target, "p2", 1, true);
    const displaced = applyAction(s, { type: "DISPLACE_KNIGHT", pid: "p1", from, target });
    expect(lastLines(s, displaced)).toContain("Ann displaced Bob's basic knight.");

    const dest = all.find(
      (v) => v !== from && v !== target && !displaced.board.knights[v] && !displaced.board.vertices[v],
    )!;
    const moved = applyAction(displaced, { type: "DISPLACED_MOVE", pid: "p2", from: target, to: dest });
    expect(lastLines(displaced, moved)).toContain("Bob moved their displaced knight.");
  });

  it("moving a knight logs it", () => {
    let s = baseState();
    const from = Object.keys(graph.vertices)[0] as VertexId;
    const to = graph.adjacentVertices[from]![0]!;
    s = setKnight(s, from, "p1", 2, true);
    const next = applyAction(s, { type: "MOVE_KNIGHT", pid: "p1", from, to });
    expect(lastLines(s, next)).toContain("Ann moved a strong knight.");
  });

  it("chasing the robber logs the hex and the victim", () => {
    let s = baseState();
    s = { ...s, barbarian: { ...s.barbarian, robberActive: true } };
    const knight = Object.keys(graph.vertices)[0] as VertexId;
    s = setKnight(s, knight, "p1", 1, true);
    const hid = numberedHexes(s, () => true).find((h) => !s.board.hexes[h]!.hasRobber)!;
    s = {
      ...s,
      players: {
        ...s.players,
        p2: { ...s.players.p2!, resources: { ...s.players.p2!.resources, ore: 1 } },
      },
    };
    const next = applyAction(s, { type: "CHASE_ROBBER", pid: "p1", knight, hid, stealFrom: "p2" });
    expect(lastLines(s, next)).toContain(
      `Ann chased the robber to ${hexLabel(s.board.hexes[hid]!)} and stole a card from Bob.`,
    );
  });
});
