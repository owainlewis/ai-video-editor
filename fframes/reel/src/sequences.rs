//! Each motif has one stage. Its centre shifts with the camera layout, while
//! motion, type sizes and the geography of the source stay the same.
use super::*;

#[derive(Deserialize)]
pub(super) struct Sequence {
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

fn fit(s: &str, max: f32, width: f32) -> f32 {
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
    svgr!(<text x="540" y={y+size*0.34} fill={ink} text-anchor="middle" font-family="Inter" font-weight="700" font-size={size} letter-spacing={-0.052*size}>{title}</text>)
}

fn prefix(line: &str, n: usize) -> &str {
    &line[..line.char_indices().nth(n).map_or(line.len(), |(ix, _)| ix)]
}

// The key sound and both input treatments share one origin.
fn typed(t: f32, cue: f32, len: f32, row: usize, count: usize) -> f32 {
    let span = (len - cue).max(0.01) * 0.62 / count.max(1) as f32;
    ramp(t, cue + row as f32 * span, span)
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
            svgr!(<text x="145" y={113.+i as f32*row_h} font-size={size} font-family="Inter" letter-spacing={-0.036*size} fill={INK}>{text}</text>)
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

    fn index<'a>(&'a self, t: f32, len: f32, ink: &'static str, accent: &'static str) -> Svgr<'a> {
        let n = self.lines.len() as f32;
        let gap = (610. / n).min(156.);
        let top = 586. - (n - 1.) * gap / 2.;
        let head = heading(&self.title, top - gap * 1.16, ink);
        let rows=self.lines.iter().enumerate().map(|(i,line)|{
            let cy=top+i as f32*gap;
            let at=self.points.as_ref().and_then(|v|v.get(i)).copied().unwrap_or(-0.17+i as f32*(len*0.42/n).min(0.24));
            let p=ease(t,at,0.32);
            let active=ease(t,self.cue+i as f32*(len-self.cue)*0.4/n,0.15);
            let size=fit(line,78.,740.);
            let y=cy+17.+(1.-p)*32.;
            svgr!(<g opacity={p}>
              <text x="108" y={y} font-family="Georgia" font-style="italic" font-size="62" fill={accent}>{format!("{:02}",i+1)}</text>
              <text x="242" y={y} font-size={size} font-family="Inter" letter-spacing={-size*0.043} fill={ink} opacity={0.64+0.36*active}>{line.as_str()}</text>
            </g>)
        }).collect::<Vec<_>>();
        svgr!(<g>{head}{rows}</g>)
    }

    fn flow<'a>(
        &'a self,
        t: f32,
        len: f32,
        ink: &'static str,
        accent: &'static str,
        paper: &'static str,
    ) -> Svgr<'a> {
        let queue = self.layout == "queue";
        let head = heading(&self.title, 233., ink);
        let steps=self.lines.iter().enumerate().map(|(i,line)|{
            let x=208.+i as f32*332.;
            let appear=ease(t,-0.25+i as f32*0.11,0.33);
            let size=fit(line,52.,285.);
            let active=if i==1 {ease(t,self.cue,0.26_f32.min(((len-self.cue)*0.4).max(0.01)))} else {0.};
            let glyph=match i {
                0=>svgr!(<g><rect x="-32" y="-25" width="64" height="54" rx="6"/><path d="M-32 -9H32 M-19 -17h1 M-9 -17h1 M-19 2l9 8 -9 8 M-3 18h18"/></g>),
                1=>svgr!(<g><circle cx="-9" cy="-9" r="22"/><path d="M8 8L30 30 M-20 -9l8 8 14 -16"/></g>),
                _=>svgr!(<g><path d="M-22 -32H8L24 -16V31H-22Z M8 -32V-15H24 M-11 5l9 9 14 -15"/></g>),
            };
            svgr!(<g opacity={appear}>
                <circle cx={x} cy="526" r="82" fill={paper} stroke={ink} stroke-width="3"/>
                <circle cx={x} cy="526" r={82.+8.*active} fill={accent} opacity={active}/>
                <g transform={format!("translate({x} 526)")} fill="none" stroke={if active>0.5{paper}else{ink}} stroke-width="5" stroke-linecap="round" stroke-linejoin="round">{glyph}</g>
                <text x={x} y="725" text-anchor="middle" font-family="Inter" font-size={size} font-weight="700" letter-spacing={-0.035*size} fill={ink}>{line.as_str()}</text>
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

    fn folder<'a>(&'a self, t: f32, len: f32, ink: &'static str) -> Svgr<'a> {
        let head = heading(&self.title, 157., ink);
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
                <text x="-253" y={42.+size*0.35} font-size={size} font-family="Inter" font-weight="700" letter-spacing={-0.035*size} fill={INK}>{line.as_str()}</text>
            </g>)
        }).collect::<Vec<_>>();
        let move_y = 28. * (1. - ease(t, -0.1, 0.5)) - 25. * ramp(t, 0., len);
        svgr!(<g>{head}<g transform={format!("translate(0 {move_y})")}>
          <rect x="123" y="481" width="834" height="422" rx="26" fill="#826336"/>
          {sheets}
          <path d="M114 684 Q114 658 140 658H418L465 702H940 Q968 702 966 730L950 905Q948 929 920 929H160Q132 929 130 905Z" fill="#d2ae73" stroke="#ebcb97" stroke-width="4"/>
          <rect x="190" y="742" width="692" height="122" rx="9" fill="#ecd6ae"/>
          <text x="536" y="822" text-anchor="middle" font-family="JetBrains Mono" font-size="54" letter-spacing="2" fill="#453722">{format!("{} files",self.lines.len())}</text>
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
              <text x="158" y={y} font-family="JetBrains Mono" font-size={size} fill={if i==0{LIME}else{SHEET}}>{piece}</text>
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

    fn print<'a>(
        &'a self,
        asset: &'a Insert,
        ctx: &FFramesContext<'a, '_>,
        frame: &Frame,
        t: f32,
        len: f32,
        ink: &'static str,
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
        let hero = self.backdrop.is_some();
        let head = if hero {
            let size = fit(&self.title, 112., 914.);
            svgr!(<text x="540" y={155.+size*0.32} text-anchor="middle" font-family="Georgia" font-style="italic" font-size={size} letter-spacing={-size*0.035} fill={ink}>{self.title.as_str()}</text>)
        } else {
            heading(&self.title, 151., ink)
        };
        let entrance = ease(t, -0.13, 0.45);
        let scale = (0.84 + 0.067 * entrance + 0.086 * ramp(t, 0., len)).min(729. / h);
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
                svgr!(<text x="540" y={88.+i as f32*83.+size*0.33} fill={INK} text-anchor="middle" font-size={size} font-family="Inter" font-weight="700" letter-spacing={-0.043*size}>{line.as_str()}</text>)
            }).collect::<Vec<_>>();
            let card = svgr!(<g transform={format!("translate(0 {y})")} opacity={p}>
                <rect x="73" y="15" rx="17" width="934" height={box_h} fill="#000000" opacity="0.2"/>
                <rect x="72" rx="16" width="936" height={box_h} fill="#f7f5ee" stroke="#d6d5cf" stroke-width="2"/>
                {copy}</g>);
            push(card, 0.69 + 0.31 * p, (540., 605.))
        };
        svgr!(<g>{head}<g transform={tr}>{shadow}{screen}{matte}</g>{lift}</g>)
    }

    pub(super) fn render<'a>(
        &'a self,
        s: &'a Shot,
        ctx: &FFramesContext<'a, '_>,
        frame: &Frame,
        t: f32,
        len: f32,
        now: f32,
    ) -> Svgr<'a> {
        let (ink, accent, paper) = if self.light {
            (INK, JADE, SHEET)
        } else {
            (SHEET, LIME, INK)
        };
        let art = match self.layout.as_str() {
            "flow" | "queue" => self.flow(t, len, ink, accent, paper),
            "prompt" => self.prompt(t, len, ink),
            "folder" => self.folder(t, len, ink),
            "terminal" => self.terminal(t, len, ink),
            "print" if s.insert.is_some() => {
                self.print(s.insert.as_ref().unwrap(), ctx, frame, t, len, ink)
            }
            _ => self.index(t, len, ink, accent),
        };
        let art = if s.sustained {
            push(art, 0.92 + 0.08 * ramp(t, 0., len), (540., 516.))
        } else {
            art
        };
        let texture = ctx.get_image("grain.png").unwrap();
        let top = if s.clip.is_none() { 332 } else { 0 };
        let photo = if let Some(bg) = &s.background {
            let video = frame
                .video_frame_at(ctx, &bg.file, t.into(), None)
                .unwrap()
                .into_image();
            let h = bg.size[1];
            let image = svgr!(<image href={video.href()} width="1080" height={h} opacity="0.57"/>);
            push(image, 1.02 + 0.06 * ramp(t, 0., len), (540., h as f32 / 2.))
        } else {
            svgr!(<g/>)
        };
        let bg = svgr!(<g><rect width="1080" height="1920" fill={paper}/>{photo}<image href={texture.href()} width="1152" height="2016" opacity="0.36"/><g transform={format!("translate(0 {top})")}>{art}</g></g>);
        if let Some(file) = &s.clip {
            let video = frame
                .video_frame_at(ctx, file, now.into(), None)
                .unwrap()
                .into_image();
            return svgr!(<g>{bg}<image href={video.href()} x="0" y="1224" width="1080" height="696"/></g>);
        }
        bg
    }
}

#[cfg(test)]
mod tests {
    use super::*;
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
