//! Each motif has one stage. Its centre shifts with the camera layout, while
//! motion, type sizes and the geography of the source stay the same.
use super::*;

#[derive(Deserialize)]
struct Readout {
    value: String,
}

#[derive(Deserialize)]
struct Source {
    reveal: Option<Readout>,
    kind: String,
    credit: String,
    point: Option<[f32; 2]>,
}

#[derive(Deserialize)]
pub(super) struct Sequence {
    source: Option<Source>,
    panels: Option<Vec<Insert>>,
    layout: String,
    title: String,
    lines: Vec<String>,
    pub(super) light: bool,
    focus: Option<[f32; 2]>,
    backdrop: Option<String>,
    points: Option<Vec<f32>>,
    pub(super) cue: f32,
}

const INK: &str = "#171917";
const SHEET: &str = "#f3f1ea";
const JADE: &str = "#0f6255";
const LIME: &str = "#b6e4c5";

pub(super) fn fit(s: &str, max: f32, width: f32) -> f32 {
    let units: f32 = s
        .chars()
        .map(|c| match c {
            ' ' | '.' | 'i' | 'l' | 't' | 'f' | 'r' => 0.38,
            'm' | 'w' | 'M' | 'W' | '@' => 0.95,
            c if c.is_ascii_lowercase() => 0.59,
            _ => 0.75,
        })
        .sum();
    max.min(width / units.max(1.))
}

fn heading<'a>(title: &'a str, y: f32, ink: &'static str) -> Svgr<'a> {
    let size = fit(title, 98., 950.);
    svgr!(<text x="540" y={y+size*0.34} fill={ink} text-anchor="middle" font-family={style::SANS} font-weight="700" font-size={size} letter-spacing={-0.052*size}>{title}</text>)
}

#[derive(Deserialize)]
pub(super) struct Intro {
    pub(super) at: f32,
    lines: [String; 2],
}

impl Intro {
    fn title(&self, t: f32, portrait: bool) -> Svgr<'_> {
        let [lead, base] = &self.lines;
        let a = ease(t, -0.12, 0.32);
        let b = ease(t, -0.05, 0.38);
        let exit = ramp(t, self.at - 0.14, 0.14);
        let y = if portrait { 920. } else { 655. };
        let top = fit(lead, 151., 843.);
        let bottom = fit(base, 145., 920.);
        let baseline = y + bottom * 0.76 + 27.;
        svgr!(<g text-anchor="middle" opacity={1.-exit} transform={format!("translate(0 {})",-32.*exit)}>
          <text x="540" y={y+49.*(1.-a)} font-family={style::SANS} font-weight="700" font-size={top} letter-spacing={-0.058*top} fill="#fff4dc" opacity={a}>{lead.as_str()}</text>
          <text x="540" y={baseline+86.*(1.-b)} font-family={style::SANS} font-weight="700" font-size={bottom} letter-spacing={-0.061*bottom} fill="#fffef9" opacity={b}>{base.as_str()}</text>
        </g>)
    }
}

fn prefix(line: &str, n: usize) -> &str {
    &line[..line.char_indices().nth(n).map_or(line.len(), |(ix, _)| ix)]
}

// The key sound and both input treatments share one origin.
fn typed(t: f32, cue: f32, len: f32, row: usize, count: usize) -> f32 {
    let span = (len - cue).max(0.01) * 0.62 / count.max(1) as f32;
    ramp(t, cue + row as f32 * span, span)
}

fn ticket_position(i: usize, t: f32, len: f32, release: f32) -> (f32, f32) {
    let entry = ease(
        t,
        i as f32 * (len * 0.075).min(0.20),
        (len * 0.20).min(0.42),
    );
    let p = ease(t, release, (len * 0.18).min(0.37));
    let lane = (1. - i as f32 + p).max(0.);
    let depth = (i as f32 - 1. - p).max(0.);
    (
        200. + lane * 340. - (1. - entry) * 710.,
        370. + depth * 132.,
    )
}

impl Sequence {
    // This is an illustrative input. It never displays simulated model output.
    fn prompt<'a>(&'a self, t: f32, len: f32, ink: &'static str) -> Svgr<'a> {
        let head = heading(&self.title, 190., ink);
        let n = self.lines.len() as f32;
        let size = self
            .lines
            .iter()
            .map(|s| fit(s, 65., 780.))
            .fold(65., f32::min);
        let row_h = 80.;
        let h = 212. + n * row_h;
        let rows=self.lines.iter().enumerate().map(|(i,line)|{
            let p=typed(t,self.cue,len,i,self.lines.len());
            let text=prefix(line,(line.chars().count() as f32*p).ceil() as usize);
            svgr!(<text x="145" y={113.+i as f32*row_h} font-size={size} font-family={style::SANS} letter-spacing={-0.036*size} fill={INK}>{text}</text>)
        }).collect::<Vec<_>>();
        let tr = format!(
            "translate(0 {})",
            575. - h / 2. + 56. * (1. - ease(t, -0.12, 0.35))
        );
        let send = if t > self.cue + (len - self.cue) * 0.62 {
            JADE
        } else {
            "#b4b5ae"
        };
        svgr!(<g>{head}<g transform={tr}>
          <rect x="76" y="12" width="928" height={h} rx="52" fill="#000" opacity="0.11"/>
          <rect x="76" width="928" height={h} rx="52" fill="#fffefa" stroke="#deded8" stroke-width="3"/>
          {rows}
          <g transform={format!("translate(174 {})",h-80.)}>
            <path d="M-23 0H23 M0 -23V23" stroke={INK} stroke-linecap="round" stroke-width="5"/>
            <circle cx="737" cy="0" r="45" fill={send}/>
            <path d="M737 21V-21L718 -2 M737 -21L756 -2" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
          </g>
        </g></g>)
    }

    fn index<'a>(
        &'a self,
        t: f32,
        len: f32,
        ink: &'static str,
        accent: &'static str,
        start: f32,
    ) -> Svgr<'a> {
        let n = self.lines.len() as f32;
        let gap = (610. / n).min(156.);
        let top = 586. - (n - 1.) * gap / 2.;
        let head = if start > 0. {
            svgr!(<g/>)
        } else {
            heading(&self.title, top - gap * 1.16, ink)
        };
        let rows=self.lines.iter().enumerate().map(|(i,line)|{
            let cy=top+i as f32*gap;
            let at=self.points.as_ref().and_then(|v|v.get(i)).copied().unwrap_or(-0.17+i as f32*(len*0.42/n).min(0.24));
            let p=ease(t,at,0.32);
            let cue=self.cue-start;
            let active=ease(t,cue+i as f32*(len-cue)*0.4/n,0.15);
            let size=fit(line,78.,740.);
            let y=cy+17.+(1.-p)*32.;
            svgr!(<g opacity={p}>
              <text x="108" y={y} font-family={style::SERIF} font-style="italic" font-size="62" fill={accent}>{format!("{:02}",i+1)}</text>
              <text x="242" y={y} font-size={size} font-family={style::SANS} letter-spacing={-size*0.043} fill={ink} opacity={0.64+0.36*active}>{line.as_str()}</text>
            </g>)
        }).collect::<Vec<_>>();
        svgr!(<g>{head}{rows}</g>)
    }

    // The same five numbered tickets cross the three columns. Only the first
    // clears the middle stage. This is an illustration, not a measured count.
    fn tickets<'a>(&'a self, t: f32, len: f32, release: f32) -> Svgr<'a> {
        let labels=self.lines.iter().enumerate().map(|(i,stage)|{
            let x=200.+i as f32*340.;
            let ink=if i==1 { "#f0d18d" } else { SHEET };
            let size=fit(stage,62.,290.);
            svgr!(<g>
              <text x={x} y="200" font-family={style::SERIF} font-style="italic" text-anchor="middle" font-size={size} fill={ink}>{stage.as_str()}</text>
              <rect x={x-146.} y="258" width="292" height="223" rx="13" fill="none" stroke={ink} stroke-width="3" opacity={if i==1{0.94}else{0.32}}/>
            </g>)
        }).collect::<Vec<_>>();
        let cards=(0..5).map(|i|{
            let (x,y)=ticket_position(i,t,len,release);
            let tr=format!("translate({x} {y})");
            svgr!(<g transform={tr}>
                <rect x="-127" y="-78" width="260" height="190" rx="6" fill="#000" opacity="0.38"/>
                <rect x="-130" y="-95" width="260" height="190" rx="6" fill={SHEET} stroke="#bfbdb8" stroke-width="2"/>
                <text x="-93" y="-17" font-family={style::SANS} font-size="60" fill={INK}>{format!("#{:02}",i+1)}</text>
                <path d="M-93 15H91 M-93 58H48" stroke="#6c8975" stroke-width="10"/>
                <path d="M-93 37H70" stroke="#b37b6b" stroke-width="10"/>
            </g>)
        }).collect::<Vec<_>>();
        svgr!(<g>{labels}{cards}</g>)
    }

    fn flow<'a>(
        &'a self,
        t: f32,
        len: f32,
        ink: &'static str,
        accent: &'static str,
        paper: &'static str,
        start: f32,
    ) -> Svgr<'a> {
        let queue = self.layout == "queue";
        if queue && start > 0. {
            return self.tickets(t, len, (self.cue - start).clamp(len * 0.52, len * 0.72));
        }
        let head = if start > 0. {
            svgr!(<g/>)
        } else {
            heading(&self.title, 233., ink)
        };
        let steps=self.lines.iter().enumerate().map(|(i,line)|{
            let x=208.+i as f32*332.;
            let appear=ease(t,-0.25+i as f32*0.11,0.33);
            let size=fit(line,52.,285.);
            let cue=self.cue-start;
            let active=if i==1 {ease(t,cue,0.26_f32.min(((len-cue)*0.4).max(0.01)))} else {0.};
            let glyph=match i {
                0=>svgr!(<g><rect x="-32" y="-25" width="64" height="54" rx="6"/><path d="M-32 -9H32 M-19 -17h1 M-9 -17h1 M-19 2l9 8 -9 8 M-3 18h18"/></g>),
                1=>svgr!(<g><circle cx="-9" cy="-9" r="22"/><path d="M8 8L30 30 M-20 -9l8 8 14 -16"/></g>),
                _=>svgr!(<g><path d="M-22 -32H8L24 -16V31H-22Z M8 -32V-15H24 M-11 5l9 9 14 -15"/></g>),
            };
            svgr!(<g opacity={appear}>
                <circle cx={x} cy="526" r="82" fill={paper} stroke={ink} stroke-width="3"/>
                <circle cx={x} cy="526" r={82.+8.*active} fill={accent} opacity={active}/>
                <g transform={format!("translate({x} 526)")} fill="none" stroke={if active>0.5{paper}else{ink}} stroke-width="5" stroke-linecap="round" stroke-linejoin="round">{glyph}</g>
                <text x={x} y="725" text-anchor="middle" font-family={style::SANS} font-size={size} font-weight="700" letter-spacing={-0.035*size} fill={ink}>{line.as_str()}</text>
            </g>)
        }).collect::<Vec<_>>();
        // Dots illustrate work in flight. They are not measured quantities.
        let dots=(0..if queue{15}else{4}).map(|i|{
            let p=(t/len+0.13-i as f32*0.042).max(0.);
            let x=if queue {(265.+p*810.).min(416.-(i/5) as f32*36.)}else{265.+(t*260.+i as f32*167.)%662.};
            let y=if queue {526.+((i%5) as f32-2.)*34.*ramp(p,0.,0.14)}else{526.};
            svgr!(<circle cx={x} cy={y} r="12" fill={accent} opacity={if queue{ramp(p,0.,0.05)}else{1.}}/>)
        }).collect::<Vec<_>>();
        let out = if queue {
            svgr!(<circle cx={612.+(t*72.)%190.} cy="526" r="12" fill={ink}/>)
        } else {
            svgr!(<g/>)
        };
        let diagram = svgr!(<g><path d="M208 526H872" stroke={ink} stroke-width="3" opacity="0.25"/>{dots}{out}{steps}</g>);
        // Move in on the accumulating work only after the viewer has seen
        // the whole process. Keep the same spatial anchor across both views.
        let move_in = if queue {
            ease(t, len * 0.49, len * 0.31)
        } else {
            0.
        };
        let diagram = push(diagram, 0.95 + 0.11 * move_in, (540., 526.));
        let indicator = if queue {
            let y = 337. + 27. * move_in;
            svgr!(<g opacity={move_in} transform={format!("translate(0 {y})")}>
                <path d="M380 -13V64 M362 45L380 64L398 45" stroke={accent} fill="none" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
            </g>)
        } else {
            svgr!(<g/>)
        };
        svgr!(<g>{head}{diagram}{indicator}</g>)
    }

    fn folder<'a>(&'a self, t: f32, len: f32, ink: &'static str, opening: bool) -> Svgr<'a> {
        let head = if opening {
            svgr!(<g/>)
        } else {
            heading(&self.title, 157., ink)
        };
        let n = self.lines.len() as f32;
        let sheets=self.lines.iter().enumerate().map(|(i,line)|{
            let at=self.points.as_ref().and_then(|v|v.get(i)).copied().unwrap_or(i as f32*(len*0.45/n).min(0.4));
            let p=ease(t,at,0.36);
            let y=718.-(426.-i as f32*318./n)*p;
            let x=540.+(i as f32-(n-1.)/2.)*12.;
            let size=fit(line,54.,548.);
            let tr=format!("translate({x} {y}) rotate({})",(-5.+i as f32*10./n)*p);
            svgr!(<g transform={tr}>
                <rect x="-375" y="-8" width="750" height="209" rx="17" fill="#070907" opacity="0.13"/>
                <rect x="-371" width="742" height="204" rx="14" stroke="#c8cac6" stroke-width="2" fill={if i%2==0{"#f7f6ef"}else{"#ecebe4"}}/>
                <path d="M-328 20h25l11 11v31h-36Z M-303 20v12h11" stroke={JADE} stroke-width="3" fill="none"/>
                <text x="-253" y={42.+size*0.35} font-size={size} font-family={style::SANS} font-weight="700" letter-spacing={-0.035*size} fill={INK}>{line.as_str()}</text>
            </g>)
        }).collect::<Vec<_>>();
        let move_y = 28. * (1. - ease(t, -0.1, 0.5)) - 25. * ramp(t, 0., len);
        svgr!(<g>{head}<g transform={format!("translate(0 {move_y})")}>
          <rect x="123" y="481" width="834" height="422" rx="26" fill="#826336"/>
          {sheets}
          <path d="M114 684 Q114 658 140 658H418L465 702H940 Q968 702 966 730L950 905Q948 929 920 929H160Q132 929 130 905Z" fill="#d2ae73" stroke="#ebcb97" stroke-width="4"/>
          <rect x="190" y="742" width="692" height="122" rx="9" fill="#ecd6ae"/>
          <text x="536" y="822" text-anchor="middle" font-family={style::SANS} font-size="54" letter-spacing="2" fill="#453722">{format!("{} files",self.lines.len())}</text>
        </g></g>)
    }

    fn terminal<'a>(&'a self, t: f32, len: f32, ink: &'static str) -> Svgr<'a> {
        let head = heading(&self.title, 202., ink);
        let size = self
            .lines
            .iter()
            .map(|s| 1240. / s.chars().count().max(1) as f32)
            .fold(56., f32::min);
        let h = 234. + self.lines.len() as f32 * 84.;
        let rows=self.lines.iter().enumerate().map(|(i,line)|{
            let progress=typed(t,self.cue,len,i,self.lines.len());
            let n=(line.chars().count() as f32*progress).ceil() as usize;
            let piece=prefix(line,n);
            let y=195.+i as f32*84.;
            let caret=progress>0. && (progress<1. || (i+1==self.lines.len() && (t*3.) as i32%2==0));
            svgr!(<g>
              <text x="158" y={y} font-family={style::SANS} font-size={size} fill={if i==0{LIME}else{SHEET}}>{piece}</text>
              <rect x={161.+size*0.6*n as f32} y={y-size*0.78} width="6" height={size} fill={SHEET} opacity={if caret{1.}else{0.}}/>
            </g>)
        }).collect::<Vec<_>>();
        let tr = format!(
            "translate(0 {})",
            590. - h / 2. + 74. * (1. - ease(t, -0.09, 0.36))
        );
        svgr!(<g>{head}<g transform={tr}><rect x="80" y="16" width="920" height={h} rx="28" fill="#000" opacity="0.12"/><rect x="80" width="920" height={h} rx="28" fill="#181a1c" stroke="#424449" stroke-width="2"/>
        <circle cx="145" cy="56" r="11" fill="#e7867b"/><circle cx="183" cy="56" r="11" fill="#e5c774"/><circle cx="221" cy="56" r="11" fill="#86c492"/>{rows}</g></g>)
    }

    // The product, its result and the operator each have a separate job.
    // Never crop UI. Only the operator's camera can bleed off the frame.
    fn take<'a>(
        &'a self,
        source: &'a Source,
        primary: &'a Insert,
        s: &'a Shot,
        ctx: &FFramesContext<'a, '_>,
        frame: &Frame,
        t: f32,
        len: f32,
        now: f32,
    ) -> Svgr<'a> {
        let panels = self.panels.as_deref().unwrap_or_default();
        let result = panels.iter().find(|p| p.label == "result");
        let angle = panels.iter().find(|p| p.label == "angle");
        let camera = s.clip.is_some();
        let pair = result.is_some();
        let split = camera || angle.is_some();
        let limit: f32 = if camera {
            1060.
        } else if split {
            1152.
        } else {
            1420.
        };
        let paper = if self.light { SHEET } else { "#121315" };
        let ink = if self.light { INK } else { SHEET };
        let reveal = source.reveal.as_ref();
        let measure = if pair { 954. } else { 960. };
        let height = if pair {
            (limit - 363.) / 2.
        } else {
            (limit - 355.).min(760.0_f32)
        };
        let entrance = ease(t, -0.08, 0.42);
        let center = if split { limit * 0.54 } else { limit * 0.58 };
        let credit = fit(&source.credit, 36., 860.);
        let size = fit(
            &self.title,
            if pair {
                93.
            } else if split {
                119.
            } else {
                142.
            },
            920.,
        );
        let big = reveal.map_or(0., |r| {
            fit(
                &r.value,
                if pair {
                    102.
                } else if split {
                    156.
                } else {
                    192.
                },
                916.,
            )
        });
        let fitted = |clip: &Insert| {
            let [w, h] = clip.size.map(|n| n as f32);
            let scale = (measure / w).min(height / h);
            (w * scale, h * scale)
        };
        let (_, h) = fitted(primary);
        let gap = 24.;
        let stack = h + result.map_or(0., |r| gap + fitted(r).1);
        let ascent = size.max(big);
        let baseline = center - (stack + ascent) * 0.5 + ascent - 30.;
        let at = self.cue.max(0.14);
        let change = if reveal.is_some() {
            ease(t, at, reveal_duration(at, len, 0.27))
        } else {
            0.
        };
        let punch = if let Some(r) = reveal {
            svgr!(<text x="540" y={baseline+42.*(1.-change)} opacity={change} font-size={big} font-weight="700" letter-spacing={big*style::title::TRACK}>{r.value.as_str()}</text>)
        } else {
            svgr!(<g/>)
        };

        let top = baseline + 65.;
        let panel = |clip: &'a Insert, y: f32, a: f32| {
            let (w, h) = fitted(clip);
            let x = (1080. - w) * 0.5;
            let item = if clip.file.ends_with(".png") {
                let img = ctx.get_image(&clip.file).unwrap();
                svgr!(<image href={img.href()} x={x} y={y} width={w} height={h}/>)
            } else {
                let img = frame
                    .video_frame_at(ctx, &clip.file, t.into(), None)
                    .unwrap()
                    .into_image();
                svgr!(<image href={img.href()} x={x} y={y} width={w} height={h}/>)
            };
            let item = push(
                item,
                0.952 + 0.048 * ease(t, 0., (len * 0.72).max(0.3)),
                (540., y + h * 0.5),
            );

            svgr!(<g opacity={a} transform={format!("translate(0 {})",36.*(1.-a))}>

              {item}</g>)
        };
        let product = panel(primary, top, 0.72 + 0.28 * entrance);
        let output = if let Some(r) = result {
            let at = self.cue.max(0.22).min(len * 0.29);
            panel(
                r,
                top + h + gap,
                ease(t, at, reveal_duration(at, len, 0.34)),
            )
        } else {
            svgr!(<g/>)
        };
        let camera = if let Some(file) = &s.clip {
            let video = frame
                .video_frame_at(ctx, file, now.into(), None)
                .unwrap()
                .into_image();
            let (x, y, w, h) = detail::presenter(true);
            svgr!(<image href={video.href()} x={x} y={y} width={w} height={h}/>)
        } else if let Some(a) = angle {
            let video = frame
                .video_frame_at(ctx, &a.file, t.into(), None)
                .unwrap()
                .into_image();
            let [w, h] = a.size.map(|n| n as f32);
            let scale = (1080. / w).max(768. / h) * (1. + 0.035 * ramp(t, 0., len));
            svgr!(<image href={video.href()} x={(1080.-w*scale)*0.5} y="1152" width={w*scale} height={h*scale}/>)
        } else {
            svgr!(<g/>)
        };
        let grain = ctx.get_image("grain.png").unwrap();
        svgr!(<g><rect width="1080" height="1920" fill={paper}/>
          <image href={grain.href()} width="1152" height="2016" opacity="0.29"/>
          <g font-family={style::SANS} text-anchor="middle" fill={ink}>
            <text x="540" y={baseline-ascent*0.91-24.} opacity="0.72" font-size={credit} letter-spacing={-0.016*credit}>{source.credit.as_str()}</text>
            <text x="540" y={baseline+30.*(1.-entrance)-40.*change} opacity={1.-change} font-size={size} font-weight="700" letter-spacing={size*style::title::TRACK}>{self.title.as_str()}</text>
            {punch}
          </g>{product}{output}{camera}</g>)
    }

    // The opening frame already carries the source. The document and the
    // highlight share a single transform, even on the recorded split.
    fn evidence<'a>(
        &'a self,
        source: &'a Source,
        screen: Svgr<'a>,
        w: f32,
        h: f32,
        t: f32,
        len: f32,
        ink: &'static str,
    ) -> Svgr<'a> {
        let demo = source.kind == "demo";
        let figure = source.kind == "figure";
        let terminal = source.kind == "example";
        let enter = ease(t, -0.12, 0.46);
        let page = source.kind == "page";
        let panorama = figure && w / h > 2.;
        let scale = ((if demo || panorama { 1010. } else { 952. }) / w).min(
            (if panorama {
                630. / 1.72
            } else if demo || figure {
                630.
            } else {
                663.
            }) / h,
        );
        let z = scale * (0.944 + 0.056 * enter + 0.034 * ramp(t, 0., len));
        let cy = if demo || figure { 605. } else { 620. };
        let tr = format!(
            "translate(540 {}) scale({z}) translate(-540 -625)",
            cy + 66. * (1. - enter)
        );
        let x = (1080. - w) * 0.5;
        let y = 625. - h * 0.5;
        // Keep text and its actual selection together. Settle on the recorded
        // point after the viewer has seen the complete page. A wide diagram
        // moves across the viewport in reading order, then holds on the result.
        let target = source.point.unwrap_or([0.5, 0.5]);
        let at = self.cue.max(1.05).min(len * 0.48);
        let focus = ease(t, at, reveal_duration(at, len, 0.46));
        let amount = if panorama {
            0.72
        } else if figure {
            0.0
        } else if terminal {
            0.04
        } else if demo {
            0.12
        } else {
            0.0
        };
        let k = 1. + amount * focus;
        let px = if panorama {
            ease(t, at + 0.38, ((len - at) * 0.62).max(0.1))
        } else {
            target[0]
        };
        let height = if panorama { h * k } else { h };
        let y0 = 625. - height * 0.5;
        let screen = push(
            screen,
            k,
            (x + w * px, if panorama { 625. } else { y + h * target[1] }),
        );
        // Preserve both text margins. Draw attention to the selected lines
        // by lowering contrast above and below them after the scroll stops.
        let shade = if page && source.point.is_some() {
            let row = target[1].clamp(0.0, 1.0);
            let upper = h * (row - 0.21).max(0.0);
            let lower = h * (0.79 - row).max(0.0);
            svgr!(<g fill="#111316" opacity={0.26*focus}>
                <rect x={x} y={y} width={w} height={upper}/>
                <rect x={x} y={y+h-lower} width={w} height={lower}/>
            </g>)
        } else {
            svgr!(<g/>)
        };
        let top = cy - 0.5 * h * scale * (if panorama { 1. + amount } else { 1. });
        let size = fit(&self.title, if figure || demo { 116. } else { 98. }, 919.);
        let credit_size = fit(&source.credit, 37., 800.);
        let left = if figure || demo { 540. } else { 66. };
        let anchor = if figure || demo { "middle" } else { "start" };
        let baseline = top - 69.;
        let label = svgr!(<g font-family={style::SANS} text-anchor={anchor} fill={ink}>
            <text x={left} y={baseline+24.*(1.-enter)} font-size={size} font-weight="700" letter-spacing={size*style::title::TRACK}>{self.title.as_str()}</text>
            <text x={left} y={baseline-size*0.94-23.} font-size={credit_size} letter-spacing={-0.025*credit_size} opacity="0.79">{source.credit.as_str()}</text>
        </g>);
        let shadow=(1..=5).map(|i|{
            let gap=i as f32*5.;
            svgr!(<rect x={x-gap} y={y0+17.-gap} width={w+2.*gap} height={height+2.*gap} rx={gap} fill="#000" opacity="0.026"/>)
        }).collect::<Vec<_>>();
        let grid = if self.light {
            let lines=(-4..=4).map(|i|{
                let pos=i as f32*112.;
                svgr!(<path d={format!("M{} -400 v1960 M0 {} h1080",540.+pos,580.+pos)} stroke="#191d28" opacity="0.061" stroke-width="1.4"/>)
            }).collect::<Vec<_>>();
            svgr!(<g>{lines}</g>)
        } else {
            svgr!(<g/>)
        };
        svgr!(<g>{grid}{label}<g transform={tr}>{shadow}
           <defs><clipPath id="source-window"><rect x={x} y={y0} width={w} height={height}/></clipPath></defs>
           <g clip-path="url(#source-window)">{screen}{shade}</g>
        </g></g>)
    }

    fn print<'a>(
        &'a self,
        asset: &'a Insert,
        ctx: &FFramesContext<'a, '_>,
        frame: &Frame,
        t: f32,
        len: f32,
        ink: &'static str,
        opening: bool,
    ) -> Svgr<'a> {
        let [w, h] = asset.size.map(|x| x as f32);
        let x = (1080. - w) / 2.;
        let y = 625. - h / 2.;
        let screen = if asset.file.ends_with(".png") {
            let still = ctx.get_image(&asset.file).unwrap();
            svgr!(<image href={still.href()} x={x} y={y} width={w} height={h}/>)
        } else {
            let v = frame
                .video_frame_at(ctx, &asset.file, t.into(), None)
                .unwrap()
                .into_image();
            svgr!(<image href={v.href()} x={x} y={y} width={w} height={h}/>)
        };
        if let Some(source) = &self.source {
            return self.evidence(source, screen, w, h, t, len, ink);
        }
        let hero = self.backdrop.is_some();
        let head = if opening {
            svgr!(<g/>)
        } else if hero {
            let size = fit(&self.title, 112., 914.);
            svgr!(<text x="540" y={155.+size*0.32} text-anchor="middle" font-family={style::SANS} font-weight="700" font-size={size} letter-spacing={-size*0.052} fill={ink}>{self.title.as_str()}</text>)
        } else {
            heading(&self.title, 151., ink)
        };
        let entrance = ease(t, -0.13, 0.45);
        let scale = (0.84 + 0.067 * entrance + 0.086 * ramp(t, 0., len))
            .min(729. / h)
            .min(942. / w);
        let tr = format!(
            "translate(540 {}) scale({scale}) rotate({}) translate(-540 -625)",
            607. + 95. * (1. - entrance),
            -2.6 * (1. - entrance)
        );
        let shadow=(1..=6).map(|i|{
            let k=i as f32*4.;
            svgr!(<rect x={x-k} y={y+19.-k} width={w+2.*k} height={h+2.*k} rx={k} fill="#000" opacity="0.038"/>)
        }).collect::<Vec<_>>();
        let matte = if let Some([a, b]) = self.focus {
            let p = ease(
                t,
                self.cue.max(0.25_f32.min(len * 0.2)),
                0.25_f32.min(((len - self.cue) * 0.35).max(0.01)),
            );
            svgr!(<g opacity={0.65*p}><rect x={x} y={y} width={w} height={h*a} fill="#06090b"/><rect x={x} y={y+h*b} width={w} height={h*(1.-b)} fill="#06090b"/></g>)
        } else {
            svgr!(<g/>)
        };
        // Lift a verified short excerpt out of a dense page. No OCR text
        // or generated quotations are introduced by the renderer.
        let lift = if self.lines.is_empty() {
            svgr!(<g/>)
        } else {
            let p = ease(
                t,
                self.cue.max(len * 0.21),
                0.28_f32.min(((len - self.cue) * 0.35).max(0.01)),
            );
            let n = self.lines.len() as f32;
            let box_h = 90. + n * 83.;
            let y = 605. - box_h / 2. + 82. * (1. - p);
            let size = self
                .lines
                .iter()
                .map(|l| fit(l, 76., 824.))
                .fold(76., f32::min);
            let copy=self.lines.iter().enumerate().map(|(i,line)|{
                svgr!(<text x="540" y={88.+i as f32*83.+size*0.33} fill={INK} text-anchor="middle" font-size={size} font-family={style::SANS} font-weight="700" letter-spacing={-0.043*size}>{line.as_str()}</text>)
            }).collect::<Vec<_>>();
            let card = svgr!(<g transform={format!("translate(0 {y})")} opacity={p}>
                <rect x="73" y="15" rx="17" width="934" height={box_h} fill="#000000" opacity="0.2"/>
                <rect x="72" rx="16" width="936" height={box_h} fill="#f7f5ee" stroke="#d6d5cf" stroke-width="2"/>
                {copy}</g>);
            push(card, 0.69 + 0.31 * p, (540., 605.))
        };
        svgr!(<g>{head}<g transform={tr}>{shadow}{screen}{matte}</g>{lift}</g>)
    }

    pub(super) fn disconnects(&self, len: f32) -> Option<[f32; 2]> {
        if self.layout != "ports" || self.lines.len() != 2 {
            return None;
        }
        Some(std::array::from_fn(|i| {
            self.points
                .as_ref()
                .and_then(|v| v.get(i))
                .copied()
                .unwrap_or(i as f32 * len * 0.48)
        }))
    }

    // An illustrated patch bay. Leave the physical slots in place when the
    // connection fails. Only the tiny status lights and the plugs should move.
    fn ports<'a>(&'a self, t: f32, len: f32) -> Svgr<'a> {
        let title = heading(&self.title, 171., INK);
        let times = self.disconnects(len).unwrap();
        let sockets = self.lines.iter().enumerate().map(|(i,label)|{
            let at=times[i];
            let p=ease(t,at,0.31);
            let x=315.+450.*i as f32;
            let glow=1.-ramp(t,at+0.09,0.35);
            let pins=(0..8).map(|j|svgr!(<rect x={-72+j*19} y="-47" width="10" height="46" rx="2" fill="#c1a777"/>)).collect::<Vec<_>>();
            let ribs=(0..5).map(|j|svgr!(<rect x="-48" y={153+j*15} width="96" height="10" rx="5" fill="#46484a"/>)).collect::<Vec<_>>();
            let size=fit(label,55.,333.);
            let tr=format!("translate({x} 538)");
            let plug=format!("translate(0 {})", 206.*p);
            svgr!(<g transform={tr}>
              <rect x="-181" y="-153" width="362" height="285" rx="22" fill="#deded7" stroke="#bbbbaf" stroke-width="2"/>
              <rect x="-144" y="-120" width="288" height="218" rx="10" fill="#3a3b39"/>
              <path d="M-111 -82H111V46H62V76H-62V46H-111Z" fill="#111212"/>
              {pins}
              <circle cx="-115" cy="74" r="9" fill="#82847e"/>
              <circle cx="-115" cy="74" r="10" fill="#ff5532" opacity={p}/>
              <circle cx="-115" cy="74" r="18" fill="#ff5532" opacity={p*glow*0.45}/>
              <g fill={INK} transform={plug}>
                <path d="M-25 150H25V1550H-25Z"/>
                <rect x="-86" y="-51" width="172" height="177" rx="15" fill="#343434"/>
                <rect x="-91" y="-26" width="182" height="157" rx="13" fill="#171918"/>
                <rect x="-63" y="-14" width="126" height="14" rx="6" fill="#454544"/>
                <path d="M-62 111H62L41 247H-41Z"/>
                {ribs}
              </g>
              <rect x="-189" y="-257" width="378" height="90" rx="7" fill={SHEET}/>
              <text x="0" y="-193" font-size={size} font-family={style::SANS} font-weight="700" fill={INK} text-anchor="middle">{label.as_str()}</text>
            </g>)
        }).collect::<Vec<_>>();
        let framing = format!(
            "translate(540 510) scale({}) translate(-540 -510)",
            1. + 0.045 * ramp(t, 0., len)
        );
        svgr!(<g transform={framing}>
           <rect x="-20" y="333" width="1120" height="391" fill="#e9e8e1"/>
           {sockets}{title}
        </g>)
    }

    // One illustrative paste. The values are explicitly supplied by the editor.
    fn sheet<'a>(&'a self, t: f32, len: f32) -> Svgr<'a> {
        let p = ease(t, self.cue, 0.20_f32.min((len - self.cue).max(0.01) * 0.7));
        let labels=self.lines.iter().enumerate().map(|(i,value)|{
            let x=if i%2==0 {111} else {396};
            let size=fit(value,52.,if i%2==0 {227.} else {629.});
            let head=i<2;
            svgr!(<text x={x} y={if head{453.}else{581.+12.*(1.-p)}} font-family={style::SANS} font-size={size} font-weight={if head{"700"}else{"400"}} fill={INK} opacity={if head{1.}else{p}}>{value.as_str()}</text>)
        }).collect::<Vec<_>>();
        let cursor = format!(
            "translate({} {})",
            316. + 128. * (1. - p),
            612. + 120. * (1. - p)
        );
        let title = fit(&self.title, 48., 880.);
        svgr!(<g>
          <rect y="188" width="1080" height="620" fill="#fefefe"/>
          <rect y="188" width="1080" height="108" fill="#175d42"/>
          <text x="56" y="258" font-size={title} font-family={style::SANS} font-weight="700" fill="#fff">{self.title.as_str()}</text>
          <rect y="296" width="1080" height="72" fill="#e3eae4"/>
          <rect y="368" width="80" height="440" fill="#e3eae4"/>
          <path d="M80 296V808 M370 296V808 M0 368H1080 M0 496H1080 M0 624H1080 M0 752H1080" stroke="#c6cfc8" stroke-width="2"/>
          <g font-family={style::SANS} font-size="36" text-anchor="middle" fill="#42574b">
            <text x="224" y="345">{"A"}</text><text x="726" y="345">{"B"}</text>
            <text x="40" y="445">{"1"}</text><text x="40" y="573">{"2"}</text><text x="40" y="701">{"3"}</text>
          </g>
          <rect x="81" y="496" width={289.+700.*p} height="128" fill="#cae9d8" fill-opacity="0.52" stroke="#187553" stroke-width="5"/>
          {labels}
          <g transform={cursor}><path d="M0 0L13 72L29 49L52 81L65 71L42 39L68 36Z" fill="#151716" stroke="#fff" stroke-width="4"/></g>
        </g>)
    }

    pub(super) fn render<'a>(
        &'a self,
        s: &'a Shot,
        ctx: &FFramesContext<'a, '_>,
        frame: &Frame,
        t: f32,
        len: f32,
        now: f32,
        demo: bool,
    ) -> Svgr<'a> {
        let (ink, accent, paper) = if self.light {
            (INK, JADE, SHEET)
        } else {
            (SHEET, LIME, INK)
        };
        if let (Some(source), Some(primary)) = (&self.source, &s.insert)
            && source.kind == "take"
        {
            return self.take(source, primary, s, ctx, frame, t, len, now);
        }
        let intro = s.intro.as_ref();
        let start = intro.map_or(0., |i| i.at);
        let local = (t - start).max(0.);
        let span = len - start;
        let art = match self.layout.as_str() {
            "flow" | "queue" => self.flow(local, span, ink, accent, paper, start),
            "prompt" => self.prompt(t, len, ink),
            "ports" if self.lines.len() == 2 => self.ports(t, len),
            "sheet" if self.lines.len() == 4 => self.sheet(t, len),
            "folder" => self.folder(local, span, ink, intro.is_some()),
            "terminal" => self.terminal(t, len, ink),
            "print" if s.insert.is_some() => self.print(
                s.insert.as_ref().unwrap(),
                ctx,
                frame,
                t,
                len,
                ink,
                intro.is_some(),
            ),
            _ => self.index(local, span, ink, accent, start),
        };
        let art = if s.sustained && self.source.is_none() {
            push(art, 0.92 + 0.08 * ramp(t, 0., len), (540., 516.))
        } else {
            art
        };
        let texture = ctx.get_image("grain.png").unwrap();
        let top = if s.clip.is_none() { 332 } else { 0 };
        let top = if intro.is_some() && self.layout != "queue" {
            top - 66
        } else {
            top
        };
        let cover = intro.map_or(0., |i| 1. - ease(t, i.at - 0.1, 0.28));
        let photo = if let Some(bg) = &s.background {
            let video = frame
                .video_frame_at(ctx, &bg.file, t.into(), None)
                .unwrap()
                .into_image();
            let h = bg.size[1] as f32;
            let alpha = if intro.is_some() {
                0.18 + 0.69 * cover
            } else {
                0.57
            };
            let image = svgr!(<image href={video.href()} width="1080" height={h} opacity={alpha}/>);
            let fill = if demo && s.wide {
                (1128. / h).max(1.)
            } else {
                1.
            };
            let pivot = if demo && s.wide { 0. } else { h / 2. };
            push(image, fill + 0.02 + 0.06 * ramp(t, 0., len), (540., pivot))
        } else {
            svgr!(<g/>)
        };
        let title = if let Some(i) = intro.filter(|i| t < i.at) {
            i.title(t, s.clip.is_none())
        } else {
            svgr!(<g/>)
        };
        let bg = svgr!(<g><rect width="1080" height="1920" fill={paper}/>{photo}<image href={texture.href()} width="1152" height="2016" opacity="0.36"/><g opacity={1.-cover} transform={format!("translate(0 {top})")}>{art}</g>{title}</g>);
        if let Some(file) = &s.clip {
            let video = frame
                .video_frame_at(ctx, file, now.into(), None)
                .unwrap()
                .into_image();
            let (x, y, w, h) = detail::presenter(demo);
            return svgr!(<g>{bg}<image href={video.href()} x={x} y={y} width={w} height={h}/></g>);
        }
        bg
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn one_ticket_advances_and_the_rest_keep_their_order() {
        for len in [1.4, 2.7, 6.0] {
            let release = len * 0.72;
            let before = |i| ticket_position(i, release, len, release);
            let after = |i| ticket_position(i, len - 1. / 30., len, release);
            assert_eq!(after(0), (880., 370.));
            assert_eq!(before(4), (200., 766.));
            for i in 1..5 {
                assert_eq!(before(i - 1), after(i));
            }
        }
    }

    #[test]
    fn plug_sound_and_picture_share_two_onsets() {
        let mut s: Sequence = serde_json::from_str(r#"{"layout":"ports","title":"Legacy","lines":["API","MCP"],"cue":0,"points":[0.3,1.7],"light":true}"#).unwrap();
        assert_eq!(s.disconnects(3.), Some([0.3, 1.7]));
        s.points = None;
        assert_eq!(s.disconnects(2.), Some([0., 0.96]));
        s.layout = "index".to_owned();
        assert_eq!(s.disconnects(2.), None);
    }

    #[test]
    fn typing_waits_for_late_audio_and_finishes_before_cut() {
        assert_eq!(typed(3.9, 4., 5., 0, 2), 0.);
        assert!(typed(4.12, 4., 5., 0, 2) > 0.);
        assert_eq!(typed(4.12, 4., 5., 1, 2), 0.);
        assert_eq!(typed(4.9, 4., 5., 1, 2), 1.);
    }
    #[test]
    fn typing_uses_complete_chars() {
        assert_eq!(prefix("café ✅", 4), "café");
        assert_eq!(prefix("€45", 0), "");
        assert_eq!(prefix("£45", 20), "£45");
    }
    #[test]
    fn scales_wide_titles_down() {
        assert!(fit("WWW", 100., 180.) < fit("ill", 100., 180.));
        assert_eq!(fit("", 100., 180.), 100.);
    }
}
