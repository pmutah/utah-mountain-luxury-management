/**
 * Family scavenger hunt and 4×4 bingo cards for a Utah Mountain Luxury stay.
 *
 * Spots are the ones each listing already publishes. The River House card may
 * name the Provo River bank, the Main Lodge, the Recreation Wing, the heated
 * game garage, the barrel sauna, the hot tub deck, and the canyon pines. The
 * Ranch card may name the fenced yard, the timber pergola and hot tub, the
 * game room (pool table and arcade cabinet), the casita walkway, and the
 * foothill view. The Lindon card may name the stone fireplace, the covered
 * porch, the fenced yard, the kitchen coffee station, and the Wasatch view.
 * A together card is the River House plus the Ranch and leaves the Lindon
 * House off the grid. Quiet hours come from the published house rules.
 * Pure functions never touch the DOM. Persistence takes a Storage-shaped
 * adapter and swallows quota and privacy errors.
 */

import { formatQuietClock } from './gathering-layout';
import { quietHoursSentence } from './house-rules';
import type { HouseId } from './market/types';

export const SCAVENGER_STORAGE_PREFIX = 'uml-canyon-scavenger-v1';

export const SHEET_TITLE = 'Family Scavenger Hunt & Bingo Sheet';

export const COPY_SHEET_LABEL = 'Copy Printable Sheet';

export const RESET_CARD_LABEL = 'Reset Card';

export const DEFAULT_TEAM_NAME = 'Canyon Crew';

export const TEAM_NAME_LIMIT = 48;

export const GRID_TILES = 16;

export const BINGO_LINE_MAX = 10;

export const WILDLIFE_RIVER_SAFETY =
  'Watch river currents with an adult. Observe deer, birds, and squirrels quietly from a distance. Leave rocks and wildflowers where they grow.';

export const SCAVENGER_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;

export type ScavengerHouse = (typeof SCAVENGER_HOUSES)[number];

export const SCAVENGER_MODES = ['around_the_house', 'provo_canyon_explorer', 'rainy_snowy_indoors'] as const;

export type ScavengerMode = (typeof SCAVENGER_MODES)[number];

export const AGE_TIERS = ['little_explorers', 'junior_rangers', 'all_ages_reunion'] as const;

export type AgeTier = (typeof AGE_TIERS)[number];

export const MODE_LABEL: Record<ScavengerMode, string> = {
  around_the_house: 'Around the House',
  provo_canyon_explorer: 'Provo Canyon Explorer',
  rainy_snowy_indoors: 'Rainy / Snowy Indoors',
};

export const AGE_LABEL: Record<AgeTier, string> = {
  little_explorers: 'Ages 3\u20136',
  junior_rangers: 'Ages 7\u201312',
  all_ages_reunion: 'All-Ages Reunion',
};

export const AGE_LEAD: Record<AgeTier, string> = {
  little_explorers: 'Short clues for ages 3\u20136. A grown-up reads them aloud.',
  junior_rangers: 'Look closer. Ages 7\u201312 can mark the card.',
  all_ages_reunion: 'Grandparents, parents, and kids share one team.',
};

export const HOUSE_LABEL: Record<ScavengerHouse, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'River House + Utah Mountain Ranch',
};

export type ScavengerTile = {
  id: string;
  house: HouseId;
  slug: string;
  clue: string;
  outdoor: boolean;
};

export type ScavengerGrid = {
  house: ScavengerHouse;
  mode: ScavengerMode;
  ageTier: AgeTier;
  tiles: readonly ScavengerTile[];
};

export type BingoKind = 'row' | 'column' | 'diagonal';

export type BingoLine = {
  id: string;
  kind: BingoKind;
  tileIds: readonly string[];
};

export type ScavengerState = {
  version: 1;
  house: ScavengerHouse;
  mode: ScavengerMode;
  ageTier: AgeTier;
  teamName: string;
  checkedIds: readonly string[];
};

export type ScavengerProgress = {
  found: number;
  total: number;
  bingos: number;
  bingoMax: number;
  blackout: boolean;
};

/** Callers may pass the browser storage object. Tests pass an in-memory store. */
export type ScavengerStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

type Seed = {
  slug: string;
  outdoor: boolean;
  little: string;
  junior: string;
  reunion: string;
};

const AMENITY_BAN: Record<HouseId, RegExp> = {
  river: /fenced\s+yard|\bpool\s+table\b|\barcade\b/i,
  ranch: /\bsauna\b|riverfront|\briver\b|\bev\s+chargers?\b/i,
  lindon: /hot\s+tub|\bsauna\b|\bpool\s+table\b|\barcade\b|\bgame\s+room\b|riverfront|\briver\b|\bpergola\b/i,
};

const AREA_PREFIXES = ['801', '435'] as const;

const DOLLAR = String.fromCharCode(36);

const RIVER_AROUND: readonly Seed[] = modeDeck([
  pack('river-bank', true,
    'With a grown-up, point to the Provo River from the bank.',
    'With a grown-up, watch the Provo River current and say if it looks fast.',
    'Share the Provo River bank view. A grown-up stays between children and the moving water.'),
  pack('great-room', false,
    'Find the Main Lodge great room.',
    'Stand in the Main Lodge great room and count the windows.',
    'Gather in the Main Lodge great room and choose a clue captain.'),
  pack('rec-wing', false,
    'Find the Recreation Wing.',
    'Walk through the Recreation Wing and name one room.',
    'Meet in the Recreation Wing and pick the next clue together.'),
  pack('game-garage', false,
    'Find the heated game garage.',
    'In the heated game garage, name one thing already stored there.',
    'Meet in the heated game garage. The youngest points to one thing already there.'),
  pack('barrel-sauna', true,
    'With a grown-up, find the barrel sauna outside.',
    'Find the barrel sauna exterior and notice if the door is shut.',
    'Find the barrel sauna exterior. A grown-up decides if anyone goes near the door.'),
  pack('hot-tub-deck', true,
    'With a grown-up, find the hot tub deck.',
    'Find the hot tub deck and see whether the cover is on.',
    'Find the hot tub deck together. The cover stays on when nobody is in the water.'),
  pack('canyon-pines', true,
    'Find the canyon pines.',
    'By the canyon pines, count trunks with your eyes and do not pull branches.',
    'Visit the canyon pines together. Leave every branch where it grows.'),
  pack('lodge-fire', false,
    'Find the fireplace in the Main Lodge.',
    'From a seat, sketch the Main Lodge fireplace.',
    'Sit by the Main Lodge fireplace for one short family story.'),
  pack('main-kitchen', false,
    'Find the long kitchen island in the Main Lodge.',
    'Count the stools at the Main Lodge kitchen island.',
    'Meet at the Main Lodge kitchen island and plan a snack you already brought.'),
  pack('dining', false,
    'Find the big dining table in the Main Lodge.',
    'Count the chairs at the Main Lodge dining table.',
    'Say hello around the Main Lodge dining table.'),
  pack('fire-pit', true,
    'With a grown-up, find the outdoor fire pit.',
    'Find the fire pit and count the chairs. A grown-up stays with any flame.',
    'Find the fire pit. Only a grown-up tends a flame, and this clue waits out quiet hours.'),
  pack('rec-kitchen', false,
    'Find the kitchen in the Recreation Wing.',
    'Name one difference between the Recreation Wing kitchen and the Main Lodge kitchen.',
    'One group finds the Recreation Wing kitchen and waves toward the Main Lodge.'),
  pack('den', false,
    'Find the den.',
    'Find the recreation room and den, then sit quietly for a moment.',
    'The quiet teammates use the den for one round of I-spy.'),
  pack('river-listen', true,
    'With a grown-up at the bank, listen for the Provo River.',
    'From a safe spot on the bank, say if the Provo River sounds loud or soft.',
    'Listen to the Provo River from the bank. Grown-ups keep everyone back from the current.'),
  pack('pine-cone', true,
    'Look for a pine cone under the canyon pines. Leave it there.',
    'Notice a pine cone under the canyon pines, then leave it on the ground.',
    'Find one pine cone shape under the canyon pines. Nobody takes it home.'),
  pack('deck-view', true,
    'From the hot tub deck, point into the canyon.',
    'From the hot tub deck, name one shape past the canyon pines.',
    'From the hot tub deck, take turns naming the canyon view.'),
]);

const RIVER_CANYON: readonly Seed[] = modeDeck([
  pack('bank-lookout', true,
    'With a grown-up, find a safe place to watch the Provo River.',
    'With a grown-up, pick a bank spot where you can see the current and still stand back.',
    'The team chooses a bank lookout. Adults keep children away from the current.'),
  pack('parkway', true,
    'Ask a grown-up where the paved trail ends.',
    'Name the Provo River Parkway, the trail the listing says ends at this house.',
    'A grown-up shows where the Provo River Parkway meets the house. Stay off the road.'),
  pack('bridal-veil', true,
    'Ask a grown-up to point toward Bridal Veil Falls.',
    'Name Bridal Veil Falls, a canyon stop the listing already lists.',
    'The team names Bridal Veil Falls. A grown-up decides if that stop is for another hour.'),
  pack('pine-wind', true,
    'Find canyon pines between you and the sky.',
    'Watch the canyon pines move in the wind. Keep your feet still.',
    'Look up through the canyon pines and let each person name a sound.'),
  pack('sundance', true,
    'Ask which way Sundance sits up the canyon.',
    'Ask a grown-up which direction Sundance Mountain Resort is from the house.',
    'A grown-up points toward Sundance Mountain Resort. The team stays on the grounds.'),
  pack('wildlife', true,
    'If you see a deer or a bird, watch quietly.',
    'Watch birds or deer from a distance. Do not follow them.',
    'The team goes quiet if deer or birds appear, and nobody walks toward them.'),
  pack('leave-nature', true,
    'Leave rocks and wildflowers where they are.',
    'Find a rock or a wildflower with your eyes, then leave it.',
    'The team notices one rock and one wildflower and leaves both in place.'),
  pack('deck-canyon', true,
    'From the hot tub deck, look down the canyon.',
    'From the hot tub deck, describe the canyon in three words.',
    'From the hot tub deck, build one sentence about the canyon, one word per person.'),
  pack('squirrels', true,
    'Look for a squirrel in the pines. Stay back.',
    'If a squirrel is in the canyon pines, watch it without chasing.',
    'Squirrels in the pines get a quiet audience, not a chase.'),
  pack('clouds', true,
    'Point to a cloud over the canyon.',
    'Sketch a cloud above the canyon from the bank, with a grown-up beside you.',
    'Each generation names a cloud over the canyon.'),
  pack('fire-sky', true,
    'From the fire pit chairs, look up. No flame is required.',
    'Sit by the fire pit, leave it unlit, and watch the canyon sky.',
    'Use the fire pit chairs as a sky seat. A grown-up owns any flame, later.'),
  pack('sauna-air', true,
    'Stand near the barrel sauna exterior and feel the canyon air.',
    'At the barrel sauna exterior, notice the air, then step back.',
    'The team pauses by the barrel sauna exterior and names the canyon air.'),
  pack('listen-water', true,
    'Listen for water. Stay with a grown-up.',
    'Count to ten while you listen to the Provo River from a safe spot.',
    'The team listens to the Provo River for ten quiet seconds, adults in front.'),
  pack('deer-creek', true,
    'Ask a grown-up to name Deer Creek Reservoir.',
    'Name Deer Creek Reservoir, a stop the listing already lists.',
    'The team repeats Deer Creek Reservoir. Going there is a grown-up plan, not this clue.'),
  pack('cone-scales', true,
    'Find a pine cone shape and leave it.',
    'Count the scales of a pine cone with your eyes, then leave it.',
    'Notice a pine cone under the canyon pines. It stays on the ground.'),
  pack('bank-rule', true,
    'Tell a grown-up that the Provo River is for watching, not wading.',
    'Say the rule: watch the Provo River from the bank, and life jackets belong on anyone who enters the water.',
    'The team repeats the river rule: watch from the bank, and life jackets go on before anyone enters the water.'),
]);

const RIVER_RAIN: readonly Seed[] = modeDeck([
  pack('rain-great', false,
    'Find the Main Lodge great room.',
    'In the Main Lodge great room, listen to the weather outside.',
    'The rainy card starts in the Main Lodge great room.'),
  pack('rain-fire', false,
    'Find the Main Lodge fireplace.',
    'Name two colors in the Main Lodge fireplace.',
    'Gather by the Main Lodge fireplace for a weather story.'),
  pack('rain-wing', false,
    'Find the Recreation Wing.',
    'Count the doorways you pass in the Recreation Wing.',
    'Move the team huddle to the Recreation Wing.'),
  pack('rain-garage', false,
    'Find the heated game garage.',
    'In the heated game garage, name one color you see.',
    'The heated game garage is the indoor play stop. Keep voices friendly.'),
  pack('rain-island', false,
    'Find the Main Lodge kitchen island.',
    'From the kitchen island, watch the weather through a window.',
    'Meet at the kitchen island and plan a warm snack you already brought.'),
  pack('rain-dining', false,
    'Find the Main Lodge dining table.',
    'Use paper you packed for one drawing at the dining table.',
    'The dining table holds a paper game the family brought.'),
  pack('rain-reckitchen', false,
    'Find the Recreation Wing kitchen.',
    'Find the second kitchen and stay away from anything hot.',
    'One family group uses the Recreation Wing kitchen while others stay in the Main Lodge.'),
  pack('rain-den', false,
    'Find the den.',
    'The den is the quiet corner. Sit for one minute.',
    'Grandparents claim the den for a soft-voice clue.'),
  pack('rain-window', false,
    'From inside, point at the rain or snow.',
    'From a Main Lodge window, describe the weather in two words.',
    'The team watches the storm from inside the Main Lodge.'),
  pack('rain-blanket', false,
    'Fold a blanket your family brought in the great room.',
    'In the great room, fold a blanket you brought into a reading seat.',
    'The team makes a reading corner with blankets the family packed.'),
  pack('rain-ispy', false,
    'Play I-spy in the great room.',
    'I-spy something tall in the Main Lodge.',
    'A grandparent leads I-spy in the Main Lodge.'),
  pack('rain-lights', false,
    'Count two lights you can see in the Recreation Wing.',
    'Count the lights switched on in the Recreation Wing.',
    'The team counts lights on in the Recreation Wing, then leaves switches as they found them.'),
  pack('rain-story', false,
    'Tell a one-sentence story in the den.',
    'Trade a one-minute story in the den.',
    'Each generation adds one sentence to a den story.'),
  pack('rain-colors', false,
    'Name a color in the heated game garage.',
    'Find three colors in the heated game garage.',
    'The youngest names colors in the heated game garage while others count them.'),
  pack('rain-snack', false,
    'Point to a snack your family brought.',
    'Choose a snack already in the kitchen. Ask a grown-up first.',
    'Plan a shared snack from food the group already brought.'),
  pack('rain-pines', false,
    'From inside, look for canyon pines through a window.',
    'From a window, find the canyon pines without going out.',
    'The team finds the canyon pines through the glass and stays indoors.'),
]);

const RANCH_AROUND: readonly Seed[] = modeDeck([
  pack('fenced-yard', true,
    'Find the fenced lawn and yard.',
    'Walk the fenced lawn and count two trees inside the fence.',
    'The team spreads out on the fenced lawn, then meets back at the gate.'),
  pack('pergola-tub', true,
    'With a grown-up, find the hot tub under the timber pergola.',
    'Find the timber pergola and see if the hot tub cover is on.',
    'The team finds the hot tub under the timber pergola. Kids stay with a grown-up, and the cover stays on when the tub is empty.'),
  pack('game-room', false,
    'Find the game room.',
    'Step into the game room and name the first thing you notice.',
    'Meet in the game room and let a grandparent pick the next clue.'),
  pack('pool-table', false,
    'Find the pool table.',
    'Find the pool table and count the balls you can see without moving them.',
    'Find the pool table together. Rack the balls only if a grown-up asks.'),
  pack('arcade', false,
    'Find the arcade cabinet.',
    'Find the arcade cabinet. Leave the volume low.',
    'Find the arcade cabinet. A grown-up decides if it turns on, and the sound stays low.'),
  pack('casita', true,
    'With a grown-up, walk to the detached casita.',
    'Follow the detached casita walkway and stop at the casita door.',
    'The team walks the detached casita walkway together and knocks if someone is resting.'),
  pack('foothills', true,
    'From the yard, point to the Lindon foothill mountain view.',
    'From the fenced yard, sketch the Lindon foothill mountain view.',
    'The team names one shape in the Lindon foothill mountain view.'),
  pack('fire-pit', true,
    'With a grown-up, find the gas fire pit.',
    'Find the gas fire pit and count the chairs. A grown-up owns any flame.',
    'Find the gas fire pit. Only a grown-up tends a flame, and this clue waits out quiet hours.'),
  pack('garden', true,
    'Find the garden beds.',
    'Look at the garden beds and leave every plant where it grows.',
    'The team visits the garden beds and agrees to pick nothing.'),
  pack('brick-fire', false,
    'Find the brick fireplace in the living room.',
    'Find the living room brick fireplace and name one color in the brick.',
    'Sit by the brick fireplace and share one family story in a soft voice.'),
  pack('dining', false,
    'Find the dining table.',
    'Count the chairs around the dining table.',
    'The whole team says hello around the dining table.'),
  pack('kitchen', false,
    'Find the kitchen island.',
    'Find the wide kitchen island and count the seats you can see.',
    'Meet at the kitchen island and plan a snack from food the family already brought.'),
  pack('theater', false,
    'Find the theater seating in the game room.',
    'Find the theater seating and pick a quiet seat.',
    'Grandparents choose the theater seating for one easy clue.'),
  pack('patio', true,
    'Find the patio furniture on the lawn.',
    'Count the patio seats inside the fenced yard.',
    'The team picks a patio seat and looks back at the house.'),
  pack('coffee', false,
    'Find the coffee maker in the kitchen.',
    'Find the coffee maker. Leave anyone\'s cup where it sits.',
    'A grown-up finds the coffee maker while the kids point from the island.'),
  pack('driveway', true,
    'Find the driveway where the family parked.',
    'Count the cars in the driveway that belong to your group.',
    'The team meets at the driveway before the next outdoor clue.'),
]);

const RANCH_CANYON: readonly Seed[] = modeDeck([
  pack('foothill-watch', true,
    'From the yard, point at the foothill mountains.',
    'Count the ridges in the Lindon foothill mountain view.',
    'Each generation names one ridge in the foothill view.'),
  pack('pergola-meet', true,
    'Meet under the timber pergola.',
    'Use the timber pergola as the meetup before any canyon drive.',
    'The team meets under the timber pergola and lets a grown-up describe the drive.'),
  pack('casita-line', true,
    'Start at the detached casita walkway.',
    'The detached casita walkway is the lineup spot before a canyon outing.',
    'Line up on the casita walkway. A grown-up leads, and nobody wanders off.'),
  pack('yard-sky', true,
    'Stand in the fenced yard and look up.',
    'From the fenced lawn, name the color of the sky over the foothills.',
    'The team looks from the fenced lawn toward the foothills and picks a cloud.'),
  pack('birds', true,
    'Listen for a bird in the yard. Stay quiet.',
    'Watch a bird in the yard from where you are. Do not follow it.',
    'The team goes quiet and listens for birds inside the fence.'),
  pack('canyon-mouth', true,
    'Ask a grown-up to point toward the Provo Canyon mouth.',
    'Name the short drive to the Provo Canyon mouth. You stay at the house for this clue.',
    'A grown-up points toward the Provo Canyon mouth while the team stays in the yard.'),
  pack('wildflowers', true,
    'If you see a wildflower, leave it.',
    'Find a wildflower with your eyes only, then leave it where it grows.',
    'The team finds one wildflower and agrees it stays put.'),
  pack('squirrels', true,
    'Look for a squirrel. Watch from far away.',
    'If a squirrel appears, watch it quietly and do not chase it.',
    'The team watches any squirrel from a distance and keeps voices soft.'),
  pack('deer', true,
    'If you see a deer, freeze and watch.',
    'Observe a deer only from far away. Never walk toward it.',
    'If deer appear on the foothills, the team watches in silence.'),
  pack('rocks', true,
    'See a rock and leave it there.',
    'Find a rock shape with your eyes. Leave every rock where it sits.',
    'The team picks a rock to notice, and nobody puts one in a pocket.'),
  pack('clouds', true,
    'Point at a cloud over the foothills.',
    'Sketch one cloud above the foothill view.',
    'Each person names a cloud over the foothills.'),
  pack('garden-hills', true,
    'Stand by the garden beds and look at the hills.',
    'From the garden beds, compare a planted flower with the hills beyond.',
    'Meet at the garden beds, then look up at the foothills together.'),
  pack('gate', true,
    'Check that the yard gate is closed.',
    'Find the fenced-yard gate and leave it closed behind you.',
    'The team checks the gate. The fence stays closed while you look at the view.'),
  pack('patio-sky', true,
    'Sit on a patio chair and look at the mountains.',
    'From a patio seat, trace the foothill skyline with your finger in the air.',
    'Grandparents take the patio seats and help name the skyline.'),
  pack('trees', true,
    'Find a tree inside the fence and look up.',
    'Count the trees you can see without leaving the fenced yard.',
    'The team picks one yard tree and leaves every branch alone.'),
  pack('quiet-plan', true,
    'Plan the outdoor clues for before quiet hours.',
    'Choose which yard clues you will finish before quiet hours begin.',
    'The team saves the rest of the yard clues for outside quiet hours.'),
]);

const RANCH_RAIN: readonly Seed[] = modeDeck([
  pack('rain-games', false,
    'Find the game room and step inside.',
    'In the game room, name three colors you can see.',
    'The team starts the rainy card in the game room.'),
  pack('rain-pool', false,
    'Find the pool table.',
    'Study the pool table and count the pockets you can see.',
    'Find the pool table. Leave the balls as they are unless a grown-up asks.'),
  pack('rain-arcade', false,
    'Find the arcade cabinet.',
    'Find the arcade cabinet and trace its shape in the air.',
    'The team finds the arcade cabinet and keeps the sound low if it is already on.'),
  pack('rain-fire', false,
    'Find the brick fireplace.',
    'Name two colors in the brick fireplace.',
    'Gather by the brick fireplace for a rainy-day story.'),
  pack('rain-theater', false,
    'Find the theater seating.',
    'Count the theater seats you can see.',
    'Grandparents pick the theater seating for the next round.'),
  pack('rain-dining', false,
    'Find the dining table.',
    'Set one paper place marker the family brought on the dining table.',
    'The team uses the dining table for a paper game with supplies you packed.'),
  pack('rain-kitchen', false,
    'Find the kitchen.',
    'Find the wide kitchen island and stay clear of the stove.',
    'Meet at the kitchen island. A grown-up handles anything hot.'),
  pack('rain-coffee', false,
    'Find the coffee maker.',
    'Find the coffee maker and leave every mug where it was.',
    'A grown-up makes a warm drink at the coffee maker if the family wants one.'),
  pack('rain-bar', false,
    'Find the bar downstairs.',
    'Find the downstairs bar. This clue is for looking only.',
    'The team looks at the bar seating. Drinks stay a grown-up choice.'),
  pack('rain-living', false,
    'Find the living room.',
    'From the living room, listen to the weather outside.',
    'The living room is the rainy-day base. Voices stay soft.'),
  pack('rain-bunk', false,
    'Find a bunk room door.',
    'Find a bunk room and count the bunks you can see from the door.',
    'Kids wave from a bunk-room doorway if the room is empty.'),
  pack('rain-snack', false,
    'Point to a snack the family already brought.',
    'Plan a snack from food already in the kitchen. Ask first.',
    'The team picks a snack that is already in the house.'),
  pack('rain-ispy', false,
    'Play one round of I-spy in the game room.',
    'I-spy something square in the game room.',
    'One grandparent leads I-spy in the game room.'),
  pack('rain-sketch', false,
    'Name the color of the arcade cabinet.',
    'Sketch the arcade cabinet on paper the family packed.',
    'The youngest describes the arcade cabinet while someone else draws it.'),
  pack('rain-felt', false,
    'Look at the pool table top.',
    'Name the color of the pool table top if you can see it.',
    'The team agrees on the color of the pool table top.'),
  pack('rain-casita', false,
    'Point toward the detached casita. Stay inside for now.',
    'Name the detached casita, then stay indoors until the weather clears.',
    'The team points toward the casita and saves the walkway for clearer weather.'),
]);

const LINDON_AROUND: readonly Seed[] = modeDeck([
  pack('stone-fire', false,
    'Find the stone fireplace in the living room.',
    'Count the stones you can see in the living-room fireplace.',
    'Gather at the stone fireplace and let the youngest name a color.'),
  pack('porch', true,
    'Find the covered front porch.',
    'Stand on the covered front porch and count the steps you used.',
    'The team meets on the covered front porch, then keeps voices soft.'),
  pack('fenced-yard', true,
    'Find the fenced yard.',
    'Walk the fenced yard and check that the gate can close.',
    'Spread out in the fenced yard, then meet at the gate.'),
  pack('kitchen', false,
    'Find the kitchen.',
    'Find the kitchen and stay back from the stove.',
    'The kitchen is the snack base. A grown-up handles anything hot.'),
  pack('coffee', false,
    'Find the coffee and tea station.',
    'Find the coffee and tea station. Leave every cup where it sits.',
    'A grown-up visits the coffee and tea station while kids point from the kitchen.'),
  pack('wasatch', false,
    'From the kitchen window, point to the mountains.',
    'From the kitchen window, find the Utah Valley view of the Wasatch peaks.',
    'The team names the Wasatch peaks in the Utah Valley view.'),
  pack('balcony', true,
    'With a grown-up, find the balcony.',
    'Step onto the balcony with a grown-up and look toward the valley.',
    'The balcony seats are for a short look at the valley. A grown-up stays with kids.'),
  pack('grill', true,
    'With a grown-up, find the barbecue grill.',
    'Find the barbecue grill. Stay back, and only a grown-up tends a flame.',
    'Find the grill together. Flames stay with a grown-up.'),
  pack('timp', false,
    'Look for the big mountain in the kitchen window.',
    'Find Mount Timpanogos in the kitchen window.',
    'A grown-up helps the team spot Mount Timpanogos through the kitchen window.'),
  pack('gate', true,
    'Find the gate in the fenced yard.',
    'Close the fenced-yard gate if you opened it.',
    'The team checks the yard gate before the next clue.'),
  pack('porch-roof', true,
    'Point to the roof of the covered front porch.',
    'From the covered porch, look at the roof that keeps the rain off.',
    'Under the covered front porch, the team looks out and stays shaded.'),
  pack('birds', true,
    'Listen for a bird. Use a whisper.',
    'From the porch, watch a bird from far away.',
    'The team goes quiet on the porch and listens for birds.'),
  pack('squirrels', true,
    'If you see a squirrel, watch it from far away.',
    'Watch any squirrel in the yard without chasing it.',
    'Squirrels get a quiet look from the team, not a chase.'),
  pack('living', false,
    'Find the living room.',
    'Find the seat that faces the stone fireplace.',
    'The living room is home base between outdoor clues.'),
  pack('suite', false,
    'Find the downstairs door. Knock if it is closed.',
    'Find the downstairs suite door and knock before you look in.',
    'The downstairs suite stays private. Knock, and skip it if someone is resting.'),
  pack('flowers', true,
    'If you see a wildflower, leave it.',
    'Notice a wildflower in or beyond the yard, then leave it.',
    'The team agrees every wildflower and rock stays where it grows.'),
]);

const LINDON_CANYON: readonly Seed[] = modeDeck([
  pack('peak-window', false,
    'From the kitchen window, point at the Wasatch peaks.',
    'Sketch the Wasatch peaks you see from the kitchen window.',
    'Each person names one peak in the Utah Valley view.'),
  pack('timp-window', false,
    'Find the tall peak in the kitchen window.',
    'Name Mount Timpanogos if a grown-up shows it in the kitchen window.',
    'A grown-up helps everyone find Mount Timpanogos from the kitchen.'),
  pack('porch-look', true,
    'On the covered front porch, look at the mountains.',
    'Use the covered front porch as your canyon lookout.',
    'The porch is the lookout. The team stays on it and keeps voices soft.'),
  pack('yard-ridges', true,
    'From the fenced yard, look at the sky over the hills.',
    'From the fenced yard, count the ridges you can see.',
    'The team spreads along the fence and looks toward the peaks.'),
  pack('balcony-valley', true,
    'With a grown-up, look at the valley from the balcony.',
    'From the balcony, describe the Utah Valley view in three words.',
    'Share the balcony lookout. Kids stay with a grown-up.'),
  pack('porch-birds', true,
    'Listen for birds from the porch.',
    'Count bird sounds from the porch without leaving it.',
    'The team listens for birds and does not chase them.'),
  pack('peak-clouds', true,
    'Point to a cloud on a peak.',
    'Watch a cloud touch the Wasatch peaks.',
    'Name a cloud sitting on the peaks.'),
  pack('flowers', true,
    'Leave every wildflower where it grows.',
    'Find a wildflower with your eyes and leave it.',
    'The team picks a wildflower to notice, and it stays in the ground.'),
  pack('rocks', true,
    'Leave rocks where they are.',
    'Notice a rock and leave it in place.',
    'Nobody pockets a rock. The team looks only.'),
  pack('deer', true,
    'If a deer appears, stop and watch.',
    'Watch deer only from far away.',
    'If deer show up, the whole team freezes and stays quiet.'),
  pack('squirrels', true,
    'Watch a squirrel from far away.',
    'If a squirrel is in the yard, keep your distance.',
    'Squirrels are a quiet clue. No chasing.'),
  pack('gate', true,
    'Keep the yard gate closed while you look out.',
    'Check the fenced gate before you study the view.',
    'The gate stays closed while the team looks toward the peaks.'),
  pack('canyon-plan', false,
    'Ask a grown-up if a canyon drive is for later.',
    'A grown-up names a canyon day. You mark this clue at the house.',
    'The team plans a canyon outing only with a grown-up, then stays here for the card.'),
  pack('sketch', false,
    'Draw a triangle that looks like a mountain.',
    'On paper you brought, sketch the peak from the kitchen window.',
    'The youngest sketches a peak while a grandparent describes it.'),
  pack('whisper', true,
    'Use a whisper on the porch.',
    'Practice a whisper on the covered porch so wildlife is not startled.',
    'The team tries one whispered sentence on the porch.'),
  pack('valley', false,
    'Say hello to the valley through the window.',
    'Name Utah Valley while you look out the kitchen window.',
    'The team says Utah Valley together, then finds one Wasatch shape.'),
]);

const LINDON_RAIN: readonly Seed[] = modeDeck([
  pack('rain-fire', false,
    'Find the stone fireplace.',
    'Name three colors in the stone fireplace.',
    'The rainy card starts at the stone fireplace.'),
  pack('rain-kitchen', false,
    'Find the kitchen.',
    'In the kitchen, listen to the weather.',
    'The kitchen is the rainy-day base.'),
  pack('rain-coffee', false,
    'Find the coffee and tea station.',
    'Count the cups you can see at the coffee and tea station without moving them.',
    'A grown-up uses the coffee and tea station if the family wants something warm.'),
  pack('rain-peaks', false,
    'From the kitchen window, find the mountains in the weather.',
    'Watch rain or snow against the Wasatch view from inside.',
    'The team watches the weather over the Wasatch peaks through the glass.'),
  pack('rain-timp', false,
    'Look for the tall peak through the window.',
    'Try to find Mount Timpanogos through the weather.',
    'A grown-up points out Mount Timpanogos if the clouds allow.'),
  pack('rain-seat', false,
    'Find the living room seat by the fireplace.',
    'Sit where you can see the stone fireplace.',
    'Grandparents choose the seats that face the fireplace.'),
  pack('rain-story', false,
    'Tell a one-sentence story by the fireplace.',
    'Add one sentence to a fireplace story.',
    'Each generation adds a sentence beside the stone fireplace.'),
  pack('rain-ispy', false,
    'Play I-spy in the living room.',
    'I-spy something made of stone.',
    'A grandparent leads I-spy around the fireplace.'),
  pack('rain-porch', false,
    'From inside the door, look at the covered front porch.',
    'Through the doorway, find the covered front porch and stay in.',
    'The team looks out at the covered porch and stays indoors.'),
  pack('rain-yard', false,
    'Point to the fenced yard through a window.',
    'Find the fenced yard through a window and save going out for clearer weather.',
    'Name the fenced yard from inside. The outdoor part waits.'),
  pack('rain-sketch', false,
    'Point to a stone shape in the fireplace.',
    'Sketch three stones from the fireplace on paper you brought.',
    'The team sketches the fireplace and compares drawings.'),
  pack('rain-mugs', false,
    'Find a mug. Ask before you touch it.',
    'Find the coffee station mugs and leave them in place.',
    'Kids point to mugs. Grown-ups pour if anyone wants a warm drink.'),
  pack('rain-suite', false,
    'Find the downstairs door and knock.',
    'The downstairs suite is quiet space. Knock, then skip it if it is in use.',
    'Respect the downstairs suite. A closed door means the clue is already done.'),
  pack('rain-blanket', false,
    'Fold a blanket your family brought.',
    'Make a reading seat from a blanket you packed.',
    'Build a soft corner with blankets the family brought.'),
  pack('rain-whisper', false,
    'Use a whisper for one whole clue.',
    'Whisper a color you see in the fireplace.',
    'The team whispers one round so the house stays calm.'),
  pack('rain-snack', false,
    'Point to a snack your family brought.',
    'Pick a snack already in the kitchen. Ask first.',
    'Plan a snack from food the group already brought.'),
]);

const CATALOG: Record<HouseId, Record<ScavengerMode, readonly Seed[]>> = {
  river: {
    around_the_house: RIVER_AROUND,
    provo_canyon_explorer: RIVER_CANYON,
    rainy_snowy_indoors: RIVER_RAIN,
  },
  ranch: {
    around_the_house: RANCH_AROUND,
    provo_canyon_explorer: RANCH_CANYON,
    rainy_snowy_indoors: RANCH_RAIN,
  },
  lindon: {
    around_the_house: LINDON_AROUND,
    provo_canyon_explorer: LINDON_CANYON,
    rainy_snowy_indoors: LINDON_RAIN,
  },
};

export function isScavengerHouse(value: unknown): value is ScavengerHouse {
  return typeof value === 'string' && (SCAVENGER_HOUSES as readonly string[]).includes(value);
}

export function normalizeScavengerHouse(value: unknown): ScavengerHouse {
  return isScavengerHouse(value) ? value : 'river';
}

export function normalizeMode(value: unknown): ScavengerMode {
  const found = SCAVENGER_MODES.find((mode) => mode === value);
  return found ?? 'around_the_house';
}

export function normalizeAgeTier(value: unknown): AgeTier {
  const found = AGE_TIERS.find((tier) => tier === value);
  return found ?? 'little_explorers';
}

export function housesOnCard(house: ScavengerHouse): readonly HouseId[] {
  return normalizeScavengerHouse(house) === 'together' ? ['river', 'ranch'] : [normalizeScavengerHouse(house) as HouseId];
}

export function houseLabel(house: ScavengerHouse): string {
  return HOUSE_LABEL[normalizeScavengerHouse(house)];
}

export function studioLead(house: ScavengerHouse): string {
  switch (normalizeScavengerHouse(house)) {
    case 'ranch':
      return 'A 16-clue bingo card for Utah Mountain Ranch, from the fenced yard to the game room.';
    case 'lindon':
      return 'A 16-clue bingo card for the Lindon House, from the stone fireplace to the fenced yard.';
    case 'together':
      return 'A two-house canyon and foothills quest for the River House and Utah Mountain Ranch. The Lindon House is not on this card.';
    default:
      return 'A 16-clue bingo card for the Provo Canyon River House. River-bank clues stay with an adult.';
  }
}

export function scavengerStorageKey(house: ScavengerHouse): string {
  return `${SCAVENGER_STORAGE_PREFIX}:${normalizeScavengerHouse(house)}`;
}

export function clueBreaksHouse(house: HouseId, text: string): boolean {
  return AMENITY_BAN[house].test(text);
}

export function quietHoursReminder(house: ScavengerHouse): string {
  const clocks = housesOnCard(house)
    .map((id) => formatQuietClock(quietHoursSentence(id)).trim())
    .filter((clock) => clock.length > 0);
  const unique = [...new Set(clocks)];
  const clock = unique.length === 1 ? unique[0] : unique.join('; ');
  if (!clock) return 'Save outdoor and yard clues for outside the published quiet hours.';
  return `Quiet hours are ${clock}. Save outdoor and yard clues for outside quiet hours.`;
}

export function buildGrid(house: ScavengerHouse, mode: ScavengerMode, ageTier: AgeTier): ScavengerGrid {
  const card = normalizeScavengerHouse(house);
  const nextMode = normalizeMode(mode);
  const nextAge = normalizeAgeTier(ageTier);
  const rows = card === 'together' ? togetherRows(nextMode) : seedsFor(card, nextMode).map((seed) => ({ house: card, seed }));
  const tiles = rows.map((row) => toTile(card, nextMode, nextAge, row.house, row.seed));
  assertCard(tiles, `${card} ${nextMode} ${nextAge}`);
  return { house: card, mode: nextMode, ageTier: nextAge, tiles };
}

export function bingoLines(grid: ScavengerGrid): readonly BingoLine[] {
  const ids = grid.tiles.map((tile) => tile.id);
  const at = (index: number): string => ids[index] ?? '';
  const lines: BingoLine[] = [];
  for (let row = 0; row < 4; row += 1) {
    const start = row * 4;
    lines.push({ id: `row-${row}`, kind: 'row', tileIds: [at(start), at(start + 1), at(start + 2), at(start + 3)] });
  }
  for (let column = 0; column < 4; column += 1) {
    lines.push({
      id: `col-${column}`,
      kind: 'column',
      tileIds: [at(column), at(column + 4), at(column + 8), at(column + 12)],
    });
  }
  lines.push({ id: 'diag-main', kind: 'diagonal', tileIds: [at(0), at(5), at(10), at(15)] });
  lines.push({ id: 'diag-anti', kind: 'diagonal', tileIds: [at(3), at(6), at(9), at(12)] });
  return lines;
}

export function countCompletedBingos(checkedIds: readonly string[] | ReadonlySet<string>, grid: ScavengerGrid): number {
  const set = asSet(checkedIds);
  return bingoLines(grid).filter((line) => line.tileIds.every((id) => id.length > 0 && set.has(id))).length;
}

export function isBlackout(checkedIds: readonly string[] | ReadonlySet<string>, grid: ScavengerGrid): boolean {
  const set = asSet(checkedIds);
  return grid.tiles.length === GRID_TILES && grid.tiles.every((tile) => set.has(tile.id));
}

export function completedLineTileIds(checkedIds: readonly string[], grid: ScavengerGrid): readonly string[] {
  const set = asSet(checkedIds);
  const seen = new Set<string>();
  const hit: string[] = [];
  for (const line of bingoLines(grid)) {
    if (!line.tileIds.every((id) => set.has(id))) continue;
    for (const id of line.tileIds) {
      if (seen.has(id)) continue;
      seen.add(id);
      hit.push(id);
    }
  }
  return hit;
}

export function progressFor(checkedIds: readonly string[], grid: ScavengerGrid): ScavengerProgress {
  const allowed = new Set(grid.tiles.map((tile) => tile.id));
  const unique = new Set(checkedIds.filter((id) => allowed.has(id)));
  return {
    found: unique.size,
    total: GRID_TILES,
    bingos: countCompletedBingos(unique, grid),
    bingoMax: BINGO_LINE_MAX,
    blackout: isBlackout(unique, grid),
  };
}

export function bingoCountLabel(count: number): string {
  const safe = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  return safe === 1 ? '1 bingo line' : `${safe} bingo lines`;
}

export function freshScavenger(house: ScavengerHouse = 'river'): ScavengerState {
  const id = normalizeScavengerHouse(house);
  return {
    version: 1,
    house: id,
    mode: 'around_the_house',
    ageTier: 'little_explorers',
    teamName: DEFAULT_TEAM_NAME,
    checkedIds: [],
  };
}

export function sanitizeTeamDraft(value: string, limit = TEAM_NAME_LIMIT): string {
  const cap = Number.isInteger(limit) && limit > 0 ? limit : TEAM_NAME_LIMIT;
  const stripped = stripSecrets(value).replace(/[\u0000-\u001F\u007F]/g, ' ');
  const trailing = /\s$/.test(stripped);
  let core = stripped.replace(/\s+/g, ' ');
  if (core.startsWith(' ')) core = core.slice(1);
  if (core.length > cap) core = core.slice(0, cap);
  if (!core.trim()) return '';
  if (trailing && !core.endsWith(' ') && core.length < cap) return `${core} `;
  return core;
}

export function sanitizeTeamName(value: string, fallback = DEFAULT_TEAM_NAME): string {
  const cleaned = sanitizeTeamDraft(value, TEAM_NAME_LIMIT).trim();
  return cleaned || fallback;
}

export function guestTextIsPublic(text: string): boolean {
  if (text.includes(DOLLAR)) return false;
  if (/\b\d{3}[-.)\s]\d{3}[-.\s]\d{4}\b/.test(text)) return false;
  if (AREA_PREFIXES.some((prefix) => text.includes(`${prefix}-`) || text.includes(`${prefix}.`))) return false;
  if (/\b(?:door|gate|lock|access)\s*codes?\b/i.test(text)) return false;
  if (/\bwi-?fi\b/i.test(text) || /\bwifi\b/i.test(text)) return false;
  if (/\bpasswords?\b/i.test(text)) return false;
  if (/\bbook\s+now\b/i.test(text)) return false;
  if (/\binstantly\s+book\b/i.test(text)) return false;
  if (/\binstant\s+book\b/i.test(text)) return false;
  if (/\bpay\s+now\b/i.test(text)) return false;
  if (/\bwe\s+will\s+charge\b/i.test(text)) return false;
  if (/\b\d(?:\.\d)?\s*-?\s*stars?\b/i.test(text)) return false;
  if (/\b\d(?:\.\d)?\s*\/\s*5\b/.test(text)) return false;
  return true;
}

export function setTeamName(state: ScavengerState, name: string): ScavengerState {
  const teamName = sanitizeTeamDraft(name, TEAM_NAME_LIMIT);
  if (teamName === state.teamName) return state;
  return { ...state, teamName };
}

export function commitTeamName(state: ScavengerState): ScavengerState {
  const teamName = sanitizeTeamName(state.teamName, DEFAULT_TEAM_NAME);
  if (teamName === state.teamName) return state;
  return { ...state, teamName };
}

export function setScavengerMode(state: ScavengerState, mode: ScavengerMode): ScavengerState {
  const next = normalizeMode(mode);
  if (next === state.mode) return state;
  return { ...state, mode: next, checkedIds: [] };
}

export function setScavengerAge(state: ScavengerState, ageTier: AgeTier): ScavengerState {
  const next = normalizeAgeTier(ageTier);
  if (next === state.ageTier) return state;
  return { ...state, ageTier: next, checkedIds: [] };
}

export function toggleTile(state: ScavengerState, tileId: string): ScavengerState {
  const grid = buildGrid(state.house, state.mode, state.ageTier);
  if (!grid.tiles.some((tile) => tile.id === tileId)) return state;
  const has = state.checkedIds.includes(tileId);
  const checkedIds = has ? state.checkedIds.filter((id) => id !== tileId) : [...state.checkedIds, tileId];
  return { ...state, checkedIds };
}

export function resetCard(state: ScavengerState): ScavengerState {
  if (state.checkedIds.length === 0) return state;
  return { ...state, checkedIds: [] };
}

export function formatScavengerSheet(state: ScavengerState): string {
  const clean = normalizeState(state);
  const grid = buildGrid(clean.house, clean.mode, clean.ageTier);
  const progress = progressFor(clean.checkedIds, grid);
  const marks = new Set(clean.checkedIds);
  const lines = grid.tiles.map((tile, index) => `${marks.has(tile.id) ? '[x]' : '[ ]'} ${index + 1}. ${tile.clue}`);
  const scope = clean.house === 'together'
    ? 'Houses on this card: Provo Canyon River House and Utah Mountain Ranch. The Lindon House is not on this card.'
    : `House: ${houseLabel(clean.house)}`;
  return [
    SHEET_TITLE,
    `${houseLabel(clean.house)} \u00b7 ${MODE_LABEL[clean.mode]} \u00b7 ${AGE_LABEL[clean.ageTier]}`,
    scope,
    `Team: ${sanitizeTeamName(clean.teamName, DEFAULT_TEAM_NAME)}`,
    '',
    ...lines,
    '',
    `Progress: ${progress.found} of ${GRID_TILES}`,
    `Bingo lines: ${progress.bingos} of ${BINGO_LINE_MAX}`,
    progress.blackout ? 'Blackout: every clue is found.' : 'Blackout: not yet.',
    '',
    quietHoursReminder(clean.house),
    WILDLIFE_RIVER_SAFETY,
  ].join('\n');
}

export function loadScavenger(store: ScavengerStore | null | undefined, house: ScavengerHouse): ScavengerState {
  const id = normalizeScavengerHouse(house);
  if (!store) return freshScavenger(id);
  try {
    const raw = store.getItem(scavengerStorageKey(id));
    if (!raw) return freshScavenger(id);
    return readStored(raw, id) ?? freshScavenger(id);
  } catch {
    return freshScavenger(id);
  }
}

export function saveScavenger(store: ScavengerStore | null | undefined, state: ScavengerState): boolean {
  if (!store) return false;
  try {
    const clean = normalizeState(state);
    store.setItem(scavengerStorageKey(clean.house), JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}

export function resetScavenger(store: ScavengerStore | null | undefined, house: ScavengerHouse): ScavengerState {
  const id = normalizeScavengerHouse(house);
  if (store) {
    try {
      store.removeItem(scavengerStorageKey(id));
    } catch {
      // A blocked store still returns a fresh card.
    }
  }
  return freshScavenger(id);
}

function pack(slug: string, outdoor: boolean, little: string, junior: string, reunion: string): Seed {
  return { slug, outdoor, little, junior, reunion };
}

function modeDeck(rows: readonly Seed[]): readonly Seed[] {
  if (rows.length !== GRID_TILES) throw new Error(`Expected ${GRID_TILES} scavenger seeds, received ${rows.length}.`);
  const slugs = new Set(rows.map((row) => row.slug));
  if (slugs.size !== GRID_TILES) throw new Error('Scavenger seeds repeat a slug.');
  return rows;
}

function seedsFor(house: HouseId, mode: ScavengerMode): readonly Seed[] {
  return CATALOG[house][mode];
}

function togetherRows(mode: ScavengerMode): readonly { house: HouseId; seed: Seed }[] {
  const river = seedsFor('river', mode).slice(0, 8);
  const ranch = seedsFor('ranch', mode).slice(0, 8);
  const rows: { house: HouseId; seed: Seed }[] = [];
  for (let index = 0; index < 8; index += 1) {
    const riverSeed = river[index];
    const ranchSeed = ranch[index];
    if (!riverSeed || !ranchSeed) throw new Error('Together card is short a house.');
    rows.push({ house: 'river', seed: riverSeed }, { house: 'ranch', seed: ranchSeed });
  }
  return rows;
}

function clueOf(seed: Seed, age: AgeTier): string {
  if (age === 'junior_rangers') return seed.junior;
  if (age === 'all_ages_reunion') return seed.reunion;
  return seed.little;
}

function toTile(card: ScavengerHouse, mode: ScavengerMode, age: AgeTier, house: HouseId, seed: Seed): ScavengerTile {
  const clue = clueOf(seed, age);
  const id = card === 'together' ? `together:${mode}:${age}:${house}:${seed.slug}` : `${house}:${mode}:${age}:${seed.slug}`;
  return { id, house, slug: seed.slug, clue, outdoor: seed.outdoor };
}

function assertCard(tiles: readonly ScavengerTile[], label: string): void {
  if (tiles.length !== GRID_TILES) throw new Error(`${label} has ${tiles.length} tiles.`);
  const ids = new Set<string>();
  const clues = new Set<string>();
  for (const tile of tiles) {
    if (ids.has(tile.id)) throw new Error(`${label} repeats ${tile.id}.`);
    if (clues.has(tile.clue)) throw new Error(`${label} repeats a clue: ${tile.clue}`);
    ids.add(tile.id);
    clues.add(tile.clue);
    if (clueBreaksHouse(tile.house, tile.clue)) throw new Error(`${label} breaks ${tile.house} facts: ${tile.clue}`);
  }
}

function asSet(checkedIds: readonly string[] | ReadonlySet<string>): ReadonlySet<string> {
  return checkedIds instanceof Set ? checkedIds : new Set(checkedIds);
}

function stripSecrets(value: string): string {
  let text = value;
  text = text.replace(/\b\d{3}[-.)\s]\d{3}[-.\s]\d{4}\b/g, ' ');
  text = text.replace(/\(\d{3}\)\s*\d{3}[-.\s]\d{4}/g, ' ');
  for (const prefix of AREA_PREFIXES) {
    text = text.replace(new RegExp(`\\b${prefix}[-.\\s)]*\\d{3}[-.\\s]*\\d{4}\\b`, 'g'), ' ');
    text = text.replace(new RegExp(`\\b${prefix}\\d{7}\\b`, 'g'), ' ');
  }
  text = text.replace(/\b(?:door|gate|lock|access)\s*codes?\b[^.]{0,24}/gi, ' ');
  text = text.replace(/\bwi-?fi\b[^.]{0,48}/gi, ' ');
  text = text.replace(/\bwifi\b[^.]{0,48}/gi, ' ');
  text = text.replace(/\bpasswords?\b[^.]{0,32}/gi, ' ');
  text = text.replace(/\bbook\s+now\b/gi, ' ');
  text = text.replace(/\binstantly\s+book\b/gi, ' ');
  text = text.replace(/\binstant\s+book\b/gi, ' ');
  text = text.replace(/\bpay\s+now\b/gi, ' ');
  text = text.replace(/\bwe\s+will\s+charge\b/gi, ' ');
  text = text.replace(/\bwe['\u2019]ll\s+charge\b/gi, ' ');
  text = text.replace(/\b\d(?:\.\d)?\s*-?\s*stars?\b/gi, ' ');
  text = text.replace(/\b\d(?:\.\d)?\s*\/\s*5\b/g, ' ');
  let guard = 0;
  while (text.includes(DOLLAR) && guard < 12) {
    const at = text.indexOf(DOLLAR);
    let end = at + 1;
    if (text[end] === ' ') end += 1;
    while (end < text.length && /[\d,.]/.test(text[end] ?? '')) end += 1;
    text = `${text.slice(0, at)} ${text.slice(end)}`;
    guard += 1;
  }
  return text;
}

function readChecks(value: unknown, grid: ScavengerGrid): string[] {
  if (!Array.isArray(value)) return [];
  const allowed = new Set(grid.tiles.map((tile) => tile.id));
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || !allowed.has(item) || seen.has(item)) continue;
    seen.add(item);
    ids.push(item);
  }
  return ids;
}

function normalizeState(state: ScavengerState): ScavengerState {
  const house = normalizeScavengerHouse(state.house);
  const mode = normalizeMode(state.mode);
  const ageTier = normalizeAgeTier(state.ageTier);
  const grid = buildGrid(house, mode, ageTier);
  const drafted = sanitizeTeamDraft(state.teamName, TEAM_NAME_LIMIT).trim();
  return {
    version: 1,
    house,
    mode,
    ageTier,
    teamName: drafted || DEFAULT_TEAM_NAME,
    checkedIds: readChecks(state.checkedIds, grid),
  };
}

function readStored(raw: string, house: ScavengerHouse): ScavengerState | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const row = parsed as Record<string, unknown>;
  if (row.version !== 1) return null;
  if (row.house !== undefined && normalizeScavengerHouse(row.house) !== house) return null;
  const mode = normalizeMode(row.mode);
  const ageTier = normalizeAgeTier(row.ageTier);
  const grid = buildGrid(house, mode, ageTier);
  const teamSource = typeof row.teamName === 'string' ? row.teamName : '';
  return {
    version: 1,
    house,
    mode,
    ageTier,
    teamName: sanitizeTeamName(teamSource, DEFAULT_TEAM_NAME),
    checkedIds: readChecks(row.checkedIds, grid),
  };
}
