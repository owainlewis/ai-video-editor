use fframes::{AudioMap, AudioTimestamp::*, AudioTrack, Compressor};

// Source seconds are the narration clock. Cut a slurred bridge between
// "commands" and "here are five things" inside the two measured pauses.
pub const CUT: f32 = 15.10;
pub const OMIT: f32 = 2.8;
pub const JOIN: f32 = 22.44;
pub const FRAMES: usize = 2316;
pub const APPROVED: f32 = 5.50;
pub const BLOCKED: f32 = 12.72;
pub const SECTIONS: [f32; 5] = [JOIN, 32., 40.82, 52.78, 63.42];
pub const REPLY: f32 = 75.56;
pub fn source(t: f32) -> f32 {
    if t < CUT { t } else { t + OMIT }
}
fn edit(t: f32) -> f32 {
    // Clamp to the seam even if subtraction rounds just below CUT.
    if t < CUT { t } else { (t - OMIT).max(CUT) }
}
fn narrator(file: &'static str, at: f32, end: f32, offset: f32) -> AudioTrack<'static> {
    AudioTrack::new(file, Second(at)..Second(end))
        .offset(offset)
        .voice()
        .highpass(78.)
        .normalize_lufs(-19.)
        .compress(Compressor {
            threshold_db: -21.,
            attack: 0.003,
            release: 0.09,
            ..Default::default()
        })
        .normalize_lufs(-14.2)
}
pub fn mix() -> AudioMap<'static> {
    let mut tracks = vec![
        narrator("intro.wav", 0., CUT, 0.),
        narrator("intro.wav", CUT, edit(JOIN), CUT + OMIT),
        narrator("voice.wav", edit(JOIN), edit(80.), JOIN),
        AudioTrack::new("score.wav", Second(0.)..Eof)
            .offset(OMIT)
            .normalize_lufs(-24.7)
            .fade_in(0.45)
            .fade_out(0.75),
    ];
    let mut sound = |file, at, db, pan| {
        tracks.push(
            AudioTrack::new(file, Second(edit(at))..Eof)
                .gain_db(db)
                .pan(pan),
        )
    };
    for (i, at) in SECTIONS.into_iter().enumerate() {
        sound(
            if i % 2 == 0 { "low.wav" } else { "air.wav" },
            at - 0.20,
            -17.,
            0.,
        );
    }
    for at in [0.12, 25.22, 42.84, 55.97] {
        for (i, delta) in [0., 0.065, 0.16, 0.29, 0.33, 0.46].into_iter().enumerate() {
            sound(
                "key.wav",
                at + delta,
                0. - (i % 3) as f32 * 2.,
                -0.12 + i as f32 * 0.05,
            );
        }
    }
    for at in [
        2.46, 4.65, 8.05, 9.81, 11.66, 26.68, 28.58, 30.24, 34.86, 37.23, 39.21, 43.19, 46.50,
        48.16, 51.24, 57.33, 60.1, 61.32, 66.89, 70.76, 71.4, 76.35,
    ] {
        sound("tap.wav", at, -12., -0.1);
    }
    for at in [APPROVED, BLOCKED, 30.1, REPLY] {
        sound("hit.wav", at - 0.04, -16., 0.)
    }
    for at in [8., 28.5, 46.12, 68.57] {
        sound("air.wav", at - 0.17, -18., 0.12)
    }
    for at in [51.36, 62.08, 73.63] {
        sound("bell.wav", at, -18., 0.12)
    }
    tracks.into()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn timebase() {
        assert_eq!(edit(CUT + OMIT), CUT);
        assert_eq!(edit(CUT + 1.), CUT);
        assert_eq!(FRAMES, (edit(80.) * 30.).round() as usize);
        for t in [0., APPROVED, BLOCKED, CUT + OMIT, JOIN, REPLY, 79.99] {
            assert!((source(edit(t)) - t).abs() < 0.001);
        }
    }
}
