//! Alternate content using the same primitives and no narration.
use fframes::{AudioMap, Duration, FFramesContext, Frame, Svgr, Video, svgr};
use studio_motion::*;
#[path = "../../../fframes/output.rs"]
mod output;
struct Proof;
impl Video for Proof {
    const WIDTH: usize = 1080;
    const HEIGHT: usize = 1920;
    const FPS: usize = 30;
    fn duration(&self) -> Duration<'_> {
        Duration::Frames(180)
    }
    fn audio(&self) -> AudioMap<'_> {
        AudioMap::none()
    }
    fn render_frame<'a>(&'a self, frame: Frame, ctx: &FFramesContext<'a, '_>) -> Svgr<'a> {
        let t = frame.index as f32 / 30.;
        let bg = stage(ctx, t >= 2.);
        let content = if t < 2. {
            terminal(
                "Studio",
                "export reel",
                ["1080 x 1920", "30 fps", "Rendering"],
                t,
                0.4,
                Some((1, ease(t, 1., 0.4))),
            )
        } else if t < 4. {
            let p = ease(t, 2., 1.25);
            let marks = Population {
                total: 60,
                selected: 45,
                columns: 10,
            }
            .draw(p, 245., 650., INK);
            let heading = title("45 frames", 150., 74., INK, p);
            browser("Render queue", 480., 740., svgr!(<g>{heading}{marks}</g>))
        } else {
            let a = node("Preview", 540., 740., 420., ease(t, 4., 0.25), false);
            let b = node("Export", 540., 1170., 420., ease(t, 4.75, 0.28), true);
            let line = wire((540., 799.), (540., 1111.), ramp(t, 4.28, 0.7), INK);
            svgr!(<g>{line}{a}{b}</g>)
        };
        finish(ctx, frame.index, svgr!(<g>{bg}{content}</g>))
    }
}
fn main() -> std::process::ExitCode {
    output::run(&Proof)
}
