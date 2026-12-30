/** Maten in meters en seconden. */
export const DT = 1 / 60;
/** Het echte zaalvoetbalveld: 40 x 20 meter. */
export const HALF_L = 20;
export const HALF_W = 10;
export const GOAL_HALF = 1.5;
export const GOAL_H = 2;
export const AREA_R = 6;
export const BALL_R = 0.11;

export const HALF_TIME = 90;
export const GRAVITY = 9.81;
/** Rolweerstand; hiermee rekent ook de pass uit hoe hard hij moet. */
export const ROLL = 2.5;
export const BOUNCE = 0.5;

/** Tijd tot een schot op volle kracht. */
export const CHARGE_TIME = 0.6;
/** Vanaf deze duur telt een druk op de passknop als diepe pass. */
export const HOLD_TIME = 0.2;
export const LUNGE_TIME = 0.22;
export const LUNGE_SPEED = 7;
export const RESTART_LIMIT = 4;
export const RESTART_DISTANCE = 5;

/** Zonder sprint loopt een speler op dit deel van zijn topsnelheid. */
export const JOG = 0.6;
/** Hoe snel een speler op gang komt en draait, in meter per seconde kwadraat. */
export const ACCEL = 15;
export const ACCEL_BALL = 12;

/** Zo ver kan een voet bij de bal. */
export const FOOT = 0.72;
/** Verder dan dit is de bal niet meer van de dribbelaar. */
export const LOSE = 1.8;
/** Binnen deze afstand kan een speler passen of schieten. */
export const KICK_REACH = 1.05;
