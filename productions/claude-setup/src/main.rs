use fframes::{AudioMap, Duration, FFramesContext, Frame, Svgr, Video, svgr};
use studio_motion::*;
mod demos;
mod mix;
mod opening;
#[path="../../../fframes/output.rs"]
mod output;
use mix::*;

struct Reel;

fn step<'a>(t: f32, i: usize, ctx: &FFramesContext<'a, '_>, frame: &Frame) -> Svgr<'a> {
    let (num, words, start, end, cut) = [
        ("01", ["Check your", "permissions."], 1.98, 3.1, 25.13),
        ("02", ["Turn on the", "sandbox."], 3.4, 4.82, 33.88),
        ("03", ["Write the", "test first."], 5.16, 6.73, 42.71),
        ("04", ["Run it on", "every stop."], 7.08, 8.99, 55.82),
        ("05", ["Get a fresh", "review."], 9.32, 10.86, 65.72),
    ][i];
    let dt = t - SECTIONS[i];
    let p = ramp(t, SECTIONS[i], cut - SECTIONS[i]);
    let photo = footage(
        ctx,
        frame,
        "desk.mp4",
        start + (end - start) * p,
        1.48 + 0.10 * p,
        416.,
        0.09,
    );
    chapter(photo, num, words, ramp(dt, 0., 0.94))
}
impl Video for Reel {
    const FPS: usize = 30;
    const WIDTH: usize = 1080;
    const HEIGHT: usize = 1920;
    fn duration(&self) -> Duration<'_> {
        Duration::Frames(FRAMES)
    }
    fn audio(&self) -> AudioMap<'_> {
        mix()
    }
    fn render_frame<'a>(&'a self, frame: Frame, ctx: &FFramesContext<'a, '_>) -> Svgr<'a> {
        let i = frame.index;
        let t = source(i as f32 / 30.);
        let film = |at, k, dim| footage(ctx, &frame, "desk.mp4", at, k, 960., dim);
        let board = |light, body: Svgr<'a>| {
            let bg = stage(ctx, light);
            svgr!(<g>{bg}{body}</g>)
        };
        let shot = if t < APPROVED {
            let bg = if t < 2.35 {
                film(5.18 + t * 0.65, 3.26 + t * 0.08, 0.36)
            } else {
                film(7.07 + (t - 2.35) * 0.6, 3.28 + t * 0.05, 0.4)
            };
            let ui = opening::prompt(t);
            svgr!(<g>{bg}{ui}</g>)
        } else if t < 8. {
            board(false, opening::chart(t, true))
        } else if t < BLOCKED {
            board(true, opening::study(t))
        } else if t < CUT {
            board(true, opening::chart(t, false))
        } else if t < JOIN {
            let bg = if t < 19.92 {
                film((t - 17.9) * 0.79, 3.24, 0.34)
            } else {
                film(3.38 + (t - 19.92) * 0.56, 3.35, 0.32)
            };
            let words = opening::guide(t);
            svgr!(<g>{bg}{words}</g>)
        } else if t < 25.13 {
            step(t, 0, ctx, &frame)
        } else if t < SECTIONS[1] {
            if t < 28.52 {
                let bg = film(5.16 + (t - 25.13) * 0.46, 3.29, 0.54);
                let body = demos::permissions(t);
                svgr!(<g>{bg}{body}</g>)
            } else {
                board(true, demos::permissions(t))
            }
        } else if t < 33.88 {
            step(t, 1, ctx, &frame)
        } else if t < SECTIONS[2] {
            board(
                true,
                push(
                    demos::sandbox(t),
                    0.93 + 0.09 * ramp(t, 33.88, 6.9),
                    (540., 960.),
                ),
            )
        } else if t < 42.71 {
            step(t, 2, ctx, &frame)
        } else if t < 46.11 {
            let bg = film(1.97 + (t - 42.71) * 0.33, 3.3, 0.47);
            let term = push(
                demos::test_first(t),
                0.968 + 0.052 * ramp(t, 42.71, 3.4),
                (540., 900.),
            );
            svgr!(<g>{bg}{term}</g>)
        } else if t < SECTIONS[3] {
            board(true, demos::sessions(t, false))
        } else if t < 55.82 {
            step(t, 3, ctx, &frame)
        } else if t < SECTIONS[4] {
            board(
                false,
                push(
                    demos::hook(t),
                    0.925 + 0.073 * ramp(t, 55.82, 7.6),
                    (540., 950.),
                ),
            )
        } else if t < 65.72 {
            step(t, 4, ctx, &frame)
        } else if t < 68.5 {
            board(true, demos::reviewer(t))
        } else if t < REPLY {
            board(true, demos::sessions(t, true))
        } else {
            let bg = if t < 77.45 {
                film(9.32 + (t - REPLY) * 0.79, 3.23, 0.33)
            } else {
                film(0.02 + (t - 77.45) * 0.63, 3.28, 0.49)
            };
            let cta = opening::close(t);
            svgr!(<g>{bg}{cta}<rect width="1080" height="1920" fill="#08090a" opacity={ramp(t,79.43,0.54)}/></g>)
        };
        finish(ctx, i, shot)
    }
}
fn main() -> std::process::ExitCode {
    output::run(&Reel)
}
