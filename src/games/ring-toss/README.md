# Ring Toss

Land rings on the necks of the bottles at the back of the booth.

## How to play

- Move the mouse to aim, and click to toss a ring. It lands where the crosshair
  is when you click.
- Your aim sways side to side, up to 40 px each way, so time your toss.
- You have 10 rings. The round ends when you are out of rings and the last ring
  has landed.
- Click again on the game over screen to play another round.

## Scoring

A ring scores when it lands within 12 px of the top of a bottle's neck. It stays
on that bottle, and a bottle only takes one ring: another ring on it scores
nothing. Bottles further back score more:

| Row    | Bottles | Points |
| ------ | ------- | ------ |
| Back   | 5       | 30     |
| Middle | 5       | 20     |
| Front  | 5       | 10     |

Your final score is saved to the carnival's score board when the round ends.

## Files

- `game.ts`: the game logic (`createState`, `toss`, `step`, `bottleAt`, `swayAt`)
  and the `ringToss` entry, the default export the midway finds.
- `game.test.ts`: tests for the game logic.
