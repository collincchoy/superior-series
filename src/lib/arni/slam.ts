/**
 * The ground-pound slam as a base move (Arni 2 preview).
 *
 * Live game: the slam is the pound power-up. Holding it lets ↓ in mid-air slam, and every slam
 * breaks what is underfoot and sends the shockwave. Preview: ↓ in mid-air always slams (the slam
 * breaks what is underfoot, cracks thin ice and presses pound switches), and the pound power-up
 * only adds the shockwave (hits nearby minions, startles fainting goats, stuns a kid-goat herd).
 *
 * Baby Arni is too small to slam (↓ in the air does nothing, with or without the power). Mega Arni
 * slams like normal Arni (he already smashes whatever he touches).
 *
 * Pure: the scene asks these and draws the answer.
 */

/** May ↓ in mid-air start a slam? */
export function canSlam(preview: boolean, holdsPound: boolean, baby: boolean): boolean {
  return preview ? !baby : holdsPound;
}

/** Does a slam that just landed send the shockwave? (Live: always, a slam needs the power.) */
export function slamShockwave(preview: boolean, holdsPound: boolean): boolean {
  return preview ? holdsPound : true;
}

/** Does the landing also crack thin ice at once and press pound switches? (Preview only: the live game has neither.) */
export function slamTouchesIceAndSwitches(preview: boolean): boolean {
  return preview;
}
