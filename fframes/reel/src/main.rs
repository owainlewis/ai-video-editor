//! One compiled Fframes composition for every script. Read the timed production
//! plan in the job directory, never compile generated text as code.
use fframes::FFramesSyncedVideoFrame;
use fframes::{
    AudioMap, AudioTimestamp::*, AudioTrack, Compressor, Duration, FFramesContext, Frame, Svgr,
    Video, svgr,
};
use serde::Deserialize;
use studio_motion::{Population, ease, push, ramp, split::*};
mod style;
mod lines;
mod detail;
mod editorial;
#[path = "../../output.rs"]
mod output;
mod sequences;
mod examples;

#[derive(Deserialize)]
struct Cut {
    #[serde(default)]
    demo: bool,
    opener: Option<String>,
    frames: usize,
    shots: Vec<Shot>,
    music: bool,
    levels: Vec<f32>,
}
#[derive(Deserialize)]
struct Caption {
    at: f32,
    text: String,
}
#[derive(Deserialize)]
struct Subject {
    name: String,
    mark: String,
    at: f32,
}
#[derive(Deserialize)]
struct Capture {
    #[serde(default)]
    full: bool,
    scan: Option<detail::Scan>,
    file: String,
    size: [usize; 2],
}
#[derive(Deserialize)]
struct Change {
    name: String,
    before: String,
    after: String,
}
#[derive(Deserialize)]
struct Insert {
    kind: String,
    label: String,
    file: String,
    size: [usize; 2],
}
#[derive(Deserialize)]
struct Shot {
    #[serde(default)]
    text: String,
    insert: Option<Insert>,
    sequence: Option<sequences::Sequence>,
    intro: Option<sequences::Intro>,
    example: Option<examples::Example>,
    #[serde(default)]
    interruption: bool,
    background: Option<Insert>,
    #[serde(default)]
    wide: bool,
    scene: Option<editorial::Scene>,
    change: Option<Change>,
    #[serde(default)]
    sustained: bool,
    captions: Vec<Caption>,
    at: f32,
    graphic: String,
    support: String,
    lines: Vec<String>,
    detail: String,
    subjects: Vec<Subject>,
    reveal: f32,
    transition: String,
    screen: Option<Capture>,
    population: Option<[usize; 2]>,
    clip: Option<String>,
    sound: Option<String>,
}

// Leave the spoken anchor alone. Fit the animation into the remainder
// of this shot, allowing a short hold before the next cut.
fn reveal_duration(cue: f32, len: f32, preferred: f32) -> f32 {
    preferred.min((len - cue).max(0.01) * 0.75)
}

impl Shot {
    fn cue(&self, len: f32) -> f32 {
        if let Some(example) = &self.example { return example.cue; }
        if let Some(intro) = &self.intro {
            return intro.at;
        }
        if let Some(first) = self
            .screen
            .as_ref()
            .and_then(|c| c.scan.as_ref())
            .and_then(|s| s.details.first())
        {
            return first.at;
        }
        if let Some(sequence) = &self.sequence {
            return sequence.cue;
        }
        match self.graphic.as_str() {
            "action" => self.reveal.max(0.45).min(len * 0.8),
            "chapter" => -0.32,
            _ => self.reveal,
        }
    }
    fn population_progress(&self, t: f32, len: f32) -> f32 {
        ease(t, self.reveal, reveal_duration(self.reveal, len, 0.84))
    }
    fn tools<'a>(&'a self, ctx: &FFramesContext<'a, '_>, t: f32) -> Svgr<'a> {
        let nodes = self
            .subjects
            .iter()
            .enumerate()
            .map(|(i, x)| tool(ctx, &x.name, &x.mark, i, self.subjects.len(), t - x.at))
            .collect::<Vec<_>>();
        surface(false, svgr!(<g>{nodes}</g>))
    }
    fn top<'a>(
        &'a self,
        ctx: &FFramesContext<'a, '_>,
        frame: &Frame,
        t: f32,
        len: f32,
    ) -> Svgr<'a> {
        let focus = self.detail.as_str();
        if let Some(c) = &self.screen {
            if let Some(scan) = &c.scan {
                return scan.render(ctx, t);
            }
            let [w, h] = c.size;
            let x = (1080 - w) / 2;
            let y = (864 - h) / 2;
            let href = if c.file.ends_with(".png") {
                ctx.get_image(&c.file).unwrap().href()
            } else {
                frame
                    .video_frame_at(ctx, &c.file, t.into(), None)
                    .unwrap()
                    .into_image()
                    .href()
            };
            if let Some(area) = self.scene.as_ref().and_then(|scene| scene.lift) {
                return detail::lift(href, c.size, area, t - self.reveal, len - self.reveal);
            }
            let picture = svgr!(<image href={href} x={x} y={y} width={w} height={h}/>);
            // Ease into native resolution without upsampling the original capture.
            let scale = if self.support == "change" && c.file.ends_with(".png") {
                0.93 + 0.07 * ease(t, 0., len)
            } else {
                1.
            };
            if self.scene.is_some() {
                return picture;
            }
            return surface(true, push(picture, scale, (540., 432.)));
        }
        let art = match self.graphic.as_str() {
            "tools" | "brand" => return self.tools(ctx, t),
            "action" => action(focus, t, self.cue(len)),
            "terminal" => {
                let cue = self.cue(len);
                return surface(false, terminal(focus, t - cue, len - cue));
            }
            "flow" => flow(focus, &self.lines[0], t, self.reveal),
            "repo" => {
                let icon = mark(ctx, "github.png", 540., 271., 220.);
                let (owner, repo) = focus.split_once('/').unwrap();
                let a = label(owner, 539., 69., "#696761");
                let b = label(repo, 675., 96., DARK);
                svgr!(<g>{icon}{a}<rect x="98" y="577" width={884.*ease(t,self.reveal,0.4)} height="126" rx="15" fill="#d5e3ff"/>{b}</g>)
            }
            "excerpt" => excerpt(
                if matches!(focus, "" | "excerpt") {
                    "“"
                } else {
                    focus
                },
                &self.lines,
                t,
            ),
            "cta" => {
                if self.support == "comment" {
                    let a = label("Comment", 532., 175., PAPER);
                    return surface(true, push(a, 0.93 + 0.07 * ease(t, 0., 0.32), (540., 432.)));
                }
                let a = label("Comment", 348., 95., PAPER);
                let b = label(focus, 592., 214., PEACH);
                let b = push(b, 0.92 + 0.08 * ease(t, self.reveal, 0.28), (540., 520.));
                return surface(true, svgr!(<g>{a}{b}</g>));
            }
            "chapter" | "stat" => {
                let a = label(focus, 316., 228., BLUE);
                let b = rows(&self.lines, 563., 90., DARK, t);
                let a = push(a, 0.85 + 0.15 * ease(t, self.reveal, 0.38), (540., 230.));
                svgr!(<g>{a}{b}</g>)
            }
            "kinetic" => {
                let body = self
                    .captions
                    .iter()
                    .enumerate()
                    .map(|(i, c)| {
                        let n = self.captions.len();
                        let size = (527. / n as f32).min(89.);
                        let y = 416. + size * (0.35 + (i as f32 - (n - 1) as f32 / 2.) * 1.13);
                        let active = t >= c.at && self.captions.get(i + 1).is_none_or(|v| t < v.at);
                        let row = label(&c.text, y, size, if active { BLUE } else { DARK });
                        svgr!(<g opacity={if t>=c.at{1.}else{0.16}}>{row}</g>)
                    })
                    .collect::<Vec<_>>();
                svgr!(<g>{body}</g>)
            }
            _ => return surface(true, rows(&self.lines, 418., 139., PAPER, t)),
        };
        if self.scene.is_some() {
            art
        } else {
            surface(false, art)
        }
    }
}
impl Video for Cut {
    const WIDTH: usize = 1080;
    const HEIGHT: usize = 1920;
    const FPS: usize = 30;
    fn duration(&self) -> Duration<'_> {
        Duration::Frames(self.frames)
    }
    fn audio(&self) -> AudioMap<'_> {
        let mut a = vec![
            AudioTrack::new("voice.wav", Second(0.)..Eof)
                .voice()
                .highpass(75.)
                .normalize_lufs(-19.)
                .compress(Compressor {
                    threshold_db: -21.,
                    attack: 0.003,
                    ..Default::default()
                })
                .normalize_lufs(-14.3),
        ];
        if self.music {
            a.push(
                AudioTrack::new("music.wav", Second(0.)..Eof)
                    .normalize_lufs(if self.shots.first().is_some_and(|s| s.scene.is_some()) {
                        -29.
                    } else {
                        -25.
                    })
                    .fade_in(0.32)
                    .fade_out(0.85),
            );
        }
        for (i, shot) in self.shots.iter().enumerate() {
            if let Some(sound) = &shot.sound {
                let end = self
                    .shots
                    .get(i + 1)
                    .map_or(self.frames as f32 / 30., |s| s.at);
                if let Some(sequence) = &shot.sequence
                    && let Some(times) = sequence.disconnects(end - shot.at)
                {
                    for at in times {
                        a.push(
                            AudioTrack::new(sound, Second(shot.at + at)..Eof).normalize_lufs(-31.),
                        );
                    }
                    continue;
                }
                let lead = shot.cue(end - shot.at);
                a.push(
                    AudioTrack::new(sound, Second((shot.at + lead).max(0.))..Eof)
                        .normalize_lufs(-30.),
                );
            }
        }
        a.into()
    }
    fn render_frame<'a>(&'a self, frame: Frame, ctx: &FFramesContext<'a, '_>) -> Svgr<'a> {
        let now = frame.index as f32 / 30.;
        let i = self
            .shots
            .partition_point(|s| s.at <= now)
            .saturating_sub(1);
        let s = &self.shots[i];
        let t = now - s.at;
        let end = self
            .shots
            .get(i + 1)
            .map_or(self.frames as f32 / 30., |x| x.at);
        let len = end - s.at;
        if let Some(example) = &s.example {
            return example.render(s, ctx, &frame, t, len, now);
        }
        if s.interruption {
            let size = sequences::fit(&s.text, 82., 890.);
            return svgr!(<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">
                <rect width="1080" height="1920" fill="#090908"/>
                <text x="540" y={960.+0.31*size} text-anchor="middle" font-family={style::SERIF} font-style="italic" font-size={size} fill="#ffdb8d">{s.text.as_str()}</text>
            </svg>);
        }
        let feature = s
            .screen
            .as_ref()
            .and_then(|c| c.scan.as_ref())
            .zip(s.background.as_ref());
        let full = s.screen.as_ref().filter(|c| c.full);
        let film = if let Some(c) = full {
            let [w, h] = c.size;
            let still = frame
                .video_frame_at(ctx, &c.file, t.into(), None)
                .unwrap()
                .into_image();
            let picture = if let Some(area) = s.scene.as_ref().and_then(|scene| scene.lift) {
                detail::lift(still.href(), c.size, area, t - s.reveal, len - s.reveal)
            } else {
                svgr!(<image href={still.href()} x={(1080-w)/2} y={(1920-h)/2} width={w} height={h}/>)
            };
            svgr!(<g><rect width="1080" height="1920" fill="#0e0f10"/>{picture}</g>)
        } else if let Some((scan, plate)) = feature {
            scan.feature(ctx, &frame, t, len, plate, s.wide)
        } else if let Some(sequence) = &s.sequence {
            sequence.render(s, ctx, &frame, t, len, now, self.demo)
        } else if let Some(scene) = &s.scene {
            scene.film(s, ctx, &frame, t, len, now, self.demo)
        } else {
            let top = s.top(ctx, &frame, t, len);
            let top = if s.sustained && s.graphic == "stat" {
                surface(
                    false,
                    push(top, 0.89 + 0.11 * ramp(t, 0., len), (540., 432.)),
                )
            } else {
                top
            };
            let bottom = if let Some(file) = &s.clip {
                let at = if file == "camera.mp4" { now } else { t };
                let image = frame
                    .video_frame_at(ctx, file, at.into(), None)
                    .unwrap()
                    .into_image();
                svgr!(<image href={image.href()} x="0" y="0" width="1080" height="864"/>)
            } else {
                match s.support.as_str() {
                    "change" => {
                        let c = s.change.as_ref().unwrap();
                        surface(
                            true,
                            change(
                                &c.name,
                                &c.before,
                                &c.after,
                                t,
                                s.reveal.clamp(len * 0.2, len * 0.58),
                            ),
                        )
                    }
                    "comment" => surface(false, comment(&s.detail, t, len)),
                    "tools" => s.tools(ctx, t),
                    "sample" if t < s.reveal => {
                        let title = rows(&s.lines, 406., 144., PAPER, t);
                        let body = push(
                            title,
                            0.82 + 0.18 * ramp(t, 0., s.reveal.max(0.01)),
                            (540., 432.),
                        );
                        surface(true, body)
                    }
                    "sample" | "population" => {
                        let [n, total] = s.population.unwrap();
                        let columns = (total as f32 * 1.45).sqrt().ceil() as usize;
                        let chart = Population {
                            total,
                            selected: n,
                            columns,
                        };
                        let start = s.reveal;
                        let body = chart.draw(s.population_progress(t, len), 142., 805., PEACH);
                        if s.support == "sample" {
                            let a = ease(t, start, reveal_duration(start, len, 0.31));
                            let heading = label(&s.detail, 465., 107., PAPER);
                            surface(
                                true,
                                svgr!(<g opacity={a}>{body}<rect x="76" y="311" width="928" height="234" rx="20" fill={DARK}/>{heading}</g>),
                            )
                        } else {
                            surface(true, body)
                        }
                    }
                    "title" => surface(true, rows(&s.lines, 399., 114., PAPER, t)),
                    _ => surface(true, waveform(&self.levels, frame.index)),
                }
            };
            svgr!(<g>{top}<g transform="translate(0 1056)">{bottom}</g></g>)
        };
        let target = self
            .shots
            .get(i + 1)
            .filter(|n| n.at - now < 0.18)
            .unwrap_or(s);
        let film = transition(ctx, film, &target.transition, now - target.at);
        let cue = s
            .captions
            .iter()
            .rev()
            .find(|c| c.at <= t)
            .unwrap_or(&s.captions[0]);
        let band = if full.is_some() || feature.is_some() || self.demo {
            detail::subtitle(&cue.text, &s.text, if s.wide { style::caption::SEAM } else { style::caption::PORTRAIT })
        } else if let Some(sequence) = s.sequence.as_ref().filter(|_| s.clip.is_none()) {
            editorial::subtitles(&cue.text, sequence.light)
        } else if s.insert.is_some() && (s.clip.is_none() || s.graphic == "cutaway") {
            editorial::subtitles(&cue.text, false)
        } else if s.wide {
            svgr!(<g><rect x="0" y="1032" width="1080" height="192" fill="#fffefa"/><text x="540" y="1149" font-family={style::SANS} font-size="62" font-weight="700" letter-spacing="-2.4" text-anchor="middle" fill="#131617">{cue.text.as_str()}</text></g>)
        } else if let Some(scene) = s.scene.as_ref().filter(|_| s.clip.is_none()) {
            editorial::subtitles(&cue.text, scene.light())
        } else if s.scene.is_some() {
            svgr!(<g><rect x="0" y="864" width="1080" height="192" fill="#fffefa"/><text x="540" y="985" font-family={style::SANS} font-size="72" font-weight="700" letter-spacing="-2.88" text-anchor="middle" fill="#17231f">{cue.text.as_str()}</text></g>)
        } else {
            rail(&cue.text)
        };
        if s.scene.is_some() {
            let opener = if i == 0
                && let Some(title) = &self.opener
            {
                detail::opening(title, t, s.wide, s.reveal)
            } else {
                svgr!(<g/>)
            };
            return svgr!(<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">{film}{opener}{band}</svg>);
        }
        let grain = ctx.get_image("grain.png").unwrap();
        let fade = ramp(now, self.frames as f32 / 30. - 0.18, 0.18);
        svgr!(<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920" viewBox="0 0 1080 1920">{film}
 <image href={grain.href()} x={-((frame.index*23%72) as f32)} y={-((frame.index*37%96) as f32)} width="1152" height="2016"/>
 <rect width="1080" height="1920" fill={DARK} opacity={fade}/>{band}</svg>)
    }
}
fn main() -> std::process::ExitCode {
    let cut: Cut = serde_json::from_slice(&std::fs::read("cut.json").expect("missing cut.json"))
        .expect("invalid timed reel");
    output::run(&cut)
}

#[cfg(test)]
mod tests {
    use super::*;

    pub(super) fn shot() -> Shot {
        serde_json::from_value(serde_json::json!({
            "at": 0, "captions": [{"at": 0, "text": "Choose later"}],
            "graphic": "terminal", "support": "population", "lines": [],
            "detail": "deploy late", "subjects": [], "reveal": 4.5,
            "transition": "cut", "population": [50, 100]
        }))
        .unwrap()
    }

    #[test]
    fn population_waits_for_the_narrated_number() {
        let shot = shot();
        assert_eq!(shot.population_progress(4.4, 5.), 0.);
        assert_eq!(shot.population_progress(4.95, 5.), 1.);
    }

    #[test]
    fn terminal_keeps_the_narrated_command_cue() {
        assert_eq!(shot().cue(5.), 4.5);
    }
}
