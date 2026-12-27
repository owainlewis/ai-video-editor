//! Script-sourced panels in the shared 1080 x 864 drawing space.
use super::*;

// Keep the two halves of a phrase comparable in width. A single long
// identifier stays intact and fits to the available measure.
pub(crate) fn phrase<'a>(text: &'a str, y: f32, max: f32, ink: &'static str, t: f32) -> Svgr<'a> {
    let width = |s: &str| {
        s.chars()
            .map(|c| match c {
                'W' | 'M' | 'w' | 'm' | '@' => 1.0,
                'i' | 'j' | 'l' | ' ' | '.' | ',' => 0.3,
                c if c.is_ascii_lowercase() => 0.57,
                _ => 0.78,
            })
            .sum::<f32>()
    };
    let mut parts = vec![text];
    if width(text) * max > 922. {
        if let Some((i, _)) = text
            .match_indices(' ')
            .min_by_key(|(i, _)| ((width(&text[..*i]) - width(&text[*i..])).abs() * 100.) as i32)
        {
            parts = vec![&text[..i], &text[i + 1..]];
        }
    }
    let span = parts.iter().map(|v| width(v)).fold(1., f32::max);
    let size = max.min(912. / span);
    let lines=parts.iter().enumerate().map(|(i,v)|{
        let p=ease(t,-0.11+0.075*i as f32,0.36);
        let cy=y+size*(0.35+1.055*(i as f32-(parts.len()-1) as f32/2.))+28.*(1.-p);
        svgr!(<text x="540" y={cy} text-anchor="middle" font-family={style::SANS} font-weight="700" font-size={size} letter-spacing={-0.045*size} fill={ink} opacity={p}>{*v}</text>)
    }).collect::<Vec<_>>();
    svgr!(<g>{lines}</g>)
}

fn drawing<'a>(key: &str, t: f32, p: f32) -> Svgr<'a> {
    let slide = format!("translate(0 {})", 20. * (1. - p));
    let picture = match key {
        "clock" => {
            let angle = format!("rotate({})", -50. + 182. * p);
            svgr!(<g><circle r="113" fill="#fff"/><path d="M0 -90V-77 M90 0H77 M0 90V77 M-90 0H-77"/><path d="M0 0L-44 -28"/><path transform={angle} d="M0 0V-80"/><circle r="8" fill={FOREST}/></g>)
        }
        "calendar" => {
            let cells=(0..12).map(|i|{
              let x=(i%4) as f32*55.-81.;
              let y=(i/4) as f32*43.-20.;
              svgr!(<circle cx={x} cy={y} r="10" stroke="none" fill={if p*12.>i as f32{FOREST}else{"#ced6ce"}}/>)
            }).collect::<Vec<_>>();
            svgr!(<g><rect x="-123" y="-102" width="246" height="212" rx="24" fill="#fff"/><path d="M-65 -124V-78M65 -124V-78M-119 -55H119"/>{cells}</g>)
        }
        "screen" => {
            svgr!(<g><rect x="-143" y="-103" width="286" height="190" rx="17" fill="#fff"/><path d="M-172 88H172L158 108H-158Z" fill={MINT}/><path d="M-141 -61H141M-118 -82H-116M-95 -82H-93M-72 -82H-70"/><rect x="-105" y="-31" width={211.*p} height="86" rx="5" stroke="none" fill={MINT}/><path transform={slide} d="M-70 10H72 M-70 31H8" opacity={p}/></g>)
        }
        "database" => {
            svgr!(<g><path d="M-111 -79V79C-111 137 111 137 111 79V-79" fill="#fff"/><ellipse cy="-79" rx="111" ry="39" fill={MINT}/><path d="M-111 -24C-111 34 111 34 111 -24M-111 28C-111 86 111 86 111 28"/><circle cx="73" cy="78" r={9.*p} fill={FOREST} stroke="none"/></g>)
        }
        "chat" => {
            svgr!(<g><path d="M-136 -64Q-136 -106 -94 -106H94Q136 -106 136 -64V28Q136 70 94 70H-27L-91 119V70H-94Q-136 70 -136 28Z" fill="#fff"/><path d={format!("M-80 -37h{} M-80 5h{}",160.*p,101.*p)}/></g>)
        }
        "people" => {
            svgr!(<g><g opacity={p} transform={slide}><circle cx="-98" cy="-41" r="37"/><circle cx="98" cy="-41" r="37"/><path d="M-174 84Q-170 0 -87 22M174 84Q170 0 87 22"/></g><circle cy="-55" r="53" fill={MINT}/><path d="M-94 99C-89 -13 89 -13 94 99Z" fill="#fff"/></g>)
        }
        "pencil" => {
            svgr!(<g><g transform="rotate(-8)"><rect x="-104" y="-128" width="208" height="256" rx="12" fill="#fff"/><path d="M-63 -73H64M-63 -35H21"/><path d={format!("M-63 67h{}",106.*p)}/><path transform={format!("translate({} 0)",106.*p-106.)} d="M45 66L58 20L159 -81L191 -49L90 52Z M58 20L90 52 M144 -66L176 -34" fill={MINT}/></g></g>)
        }
        "folder" => {
            svgr!(<g><path d="M-144 81V-98H-38L-9 -68H142V81Z" fill="#fff"/><path transform={slide} d="M-95 -22V-100H102V-22M-55 -68H65" fill="#fff" opacity={p}/><path d="M-156 -33H156L137 106H-137Z" fill={MINT}/></g>)
        }
        "lock" => {
            svgr!(<g><path transform={format!("translate(0 {})",35.*p-35.)} d="M-67 0V-42A67 67 0 0 1 67 -42V-27"/><rect x="-103" y="-23" width="206" height="150" rx="23" fill={MINT}/><circle cy="34" r="14" fill={FOREST}/><path d="M0 43V76"/></g>)
        }
        _ => {
            svgr!(<g><path d="M-70 -71L-142 0L-70 71M70 -71L142 0L70 71"/><path d={format!("M-31 100l{} {}",62.*p,-200.*p)}/></g>)
        }
    };
    let q = ease(t, -0.18, 0.48);
    let tr = format!(
        "translate(540 {}) scale({})",
        300. + 29. * (1. - q),
        1.2 + q * 0.16
    );
    svgr!(<g transform={tr} fill="none" stroke={FOREST} stroke-width="8" stroke-linejoin="round" stroke-linecap="round">{picture}</g>)
}

impl Scene {
    fn transfer<'a>(&'a self, t: f32, cue: f32, len: f32) -> Svgr<'a> {
        let nodes = &self.nodes;
        let [src, dst] = self.link.unwrap_or([0, 1]);
        let gap = if nodes.len() == 3 { 344. } else { 508. };
        let x = |i: usize| 540. + gap * (i as f32 - (nodes.len() - 1) as f32 / 2.);
        let f = ramp(t, (cue - 0.64).max(0.), 0.82_f32.min(len * 0.56));
        let q = f * f * (3. - 2. * f);
        let a = x(src);
        let b = x(dst);
        let mid = a + (b - a) * q;
        let py = 543. - 246. * 4. * q * (1. - q);
        // Attach the message to the active arc. A return trip keeps the
        // endpoints fixed and reverses the motion across the same curve.
        let packet = serif(self.title.as_str(), 177., 134., INK);
        let span = (a + b) * 0.5 - 540.;
        let tr = format!(
            "translate({} {})",
            if self.title.chars().count() <= 5 {
                span
            } else {
                0.
            },
            36. * (1. - ease(t, -0.015, 0.43))
        );
        let packet = svgr!(<g transform={tr}>{packet}</g>);
        let items=nodes.iter().enumerate().map(|(i,v)|{
        let cx=x(i);
        let w=gap*0.85;
        let sz=((w-32.)/(v.chars().count().max(1) as f32*0.69)).min(64.);
        let active=if q<0.5{i==src}else{i==dst};
        let alpha=if i==src||i==dst{1.}else{0.49};
        svgr!(<g opacity={alpha}><rect x={cx-w/2.} y="540" width={w} height="163" rx="20" fill={if active{MINT}else{"#fff"}} stroke={if active{FOREST}else{"#a3afa8"}} stroke-width="3"/>
        <text x={cx} y={621.+0.34*sz} text-anchor="middle" font-family={style::SANS} font-weight="700" font-size={sz} letter-spacing={-sz*0.04} fill={INK}>{v.as_str()}</text></g>)
    }).collect::<Vec<_>>();
        let sign = (b - a).signum();
        let arc = format!(
            "M{a} 543Q{} 51 {b} 543 M{} 516L{b} 543L{} 528",
            (a + b) * 0.5,
            b - sign * 27.,
            b + sign * 7.
        );
        svgr!(<g>{packet}<path d={arc} fill="none" stroke={FOREST} stroke-width="5" stroke-linecap="round"/>
    {items}<circle cx={mid} cy={py} r="17" fill={FOREST} stroke="#f6f6f1" stroke-width="4"/></g>)
    }
    pub(super) fn button<'a>(&'a self, t: f32, cue: f32) -> Svgr<'a> {
        let p = ease(t, (cue - 0.45).max(0.), 0.45);
        let press = ramp(t, cue, 0.28);
        let tr = format!("translate({} {})", 868. - 173. * p, 700. - 210. * p);
        let text = label(&self.title, 460., 84., "#fff");
        let button = push(
            svgr!(<g><rect x="130" y="332" width="820" height="200" rx="100" fill={FOREST}/>{text}</g>),
            1. - 0.045 * (press * std::f32::consts::PI).sin(),
            (540., 432.),
        );
        svgr!(<g>{button}<circle cx="695" cy="490" r={105.*press} opacity={1.-press} fill="none" stroke="#9dc6af" stroke-width="6"/><path transform={tr} d="M0 0 L24 94 L42 67 L66 104 L82 93 L56 58 L91 51 Z" stroke="#fff" stroke-width="6" stroke-linejoin="round" fill={INK}/></g>)
    }
    pub(super) fn response<'a>(&'a self, t: f32, len: f32) -> Svgr<'a> {
        let n = self.title.chars().count();
        let q = ramp(t, len * 0.1, (len * 0.43).min(0.67));
        let word = self
            .title
            .chars()
            .take((n as f32 * q) as usize)
            .collect::<String>();
        let done = ease(t, len * 0.72, 0.25);
        let size = (1000. / n as f32).min(76.);
        let prompt = serif("Comment", 318., 106., PAPER);
        let wake=lines::field(t,746.);
        svgr!(<g>{wake}{prompt}<rect x="95" y="421" width="890" height="186" rx="35" fill={style::line::SURFACE} stroke={style::line::BORDER} stroke-width="3"/><text x="167" y={512.+0.35*size} font-family={style::SANS} font-size={size} letter-spacing={-0.04*size} font-weight="700" fill={PAPER}>{word}</text><circle cx="889" cy="514" r="67" fill={style::line::ACCENT}/><g fill="none" stroke={INK} stroke-linecap="round" stroke-width="8"><path opacity={1.-done} d="M889 544V484 M861 512L889 484L917 512"/><path opacity={done} d="M860 511L882 533L918 495"/></g></g>)
    }
    pub(super) fn ink<'a>(&'a self, t: f32, len: f32) -> Svgr<'a> {
        let cue = self.reveal;
        let p = ease(t, cue, reveal_duration(cue, len, 0.5_f32.min(len * 0.23)));
        let name = self.title.as_str();
        match self.kind.as_str() {
            "illustration" => {
                let icon = drawing(self.symbol.as_deref().unwrap_or(""), t, p);
                let text = phrase(name, 642., 103., INK, t);
                svgr!(<g>{icon}{text}</g>)
            }
            "tally" => {
                let values = self.values.unwrap();
                let entries=self.lines.iter().enumerate().map(|(i,label)|{
    let n=values[i] as usize;
    let y=267.+i as f32*324.;
    let a=if i==0&&self.lines.len()==2{1.}else{ease(t,-0.06,0.38)};
    let number=n.to_string();
    let size=(820./label.chars().count() as f32).min(70.);
    let dots=(0..n).map(|j|{
      let p=if a>=1.{1.}else{ease(t,0.022*j as f32,0.21)};
      svgr!(<circle cx={349.+j as f32*63.} cy={y+57.} r={p*18.} fill={if i==0{"#75897e"}else{FOREST}}/>)
    }).collect::<Vec<_>>();
    svgr!(<g opacity={a}><text x="190" y={y+67.} font-family={style::SANS} font-weight="700" font-size="204" fill={FOREST} text-anchor="middle">{number}</text>
    <text x="325" y={y-15.} font-family={style::SANS} font-weight="700" font-size={size} letter-spacing={-0.04*size} fill={INK}>{label.as_str()}</text>{dots}</g>)
 }).collect::<Vec<_>>();
                svgr!(<g>{entries}</g>)
            }
            "bars" => {
                let values = self.values.unwrap();
                let largest = values[0].max(values[1]);
                let unit = serif(name, 185., 84., FOREST);
                let bars=self.lines.iter().enumerate().map(|(i,v)|{
                let y=359.+i as f32*249.;
                let a=if i==0{ease(t,-0.13,0.48)}else{p};
                let q=values[i]/largest;
                let sz=(1160./v.chars().count().max(1) as f32).min(103.);
                svgr!(<g>
                 <text x="108" y={y} font-family={style::SANS} font-weight="700" letter-spacing={-sz*0.045} font-size={sz} fill={INK} opacity={a}>{v.as_str()}</text>
                 <rect x="108" y={y+35.} width="864" height="52" rx="8" fill="#e1e6e0"/>
                 <rect x="108" y={y+35.} width={864.*a*q} height="52" rx="8" fill={if i==0{"#92a49c"}else{FOREST}}/>
                </g>)
              }).collect::<Vec<_>>();
                svgr!(<g>{unit}{bars}</g>)
            }
            "route" => self.transfer(t, cue, len),
            "example" => {
                let heading = serif(name, 189., 74., MINT);
                let labels=self.lines.iter().enumerate().map(|(i,v)|{
      let y=400.+i as f32*215.;
      let n=v.chars().count().max(1) as f32;
      let size=(1440./n).min(if i==0{94.}else{112.});
      let p=if i==0{1.}else{ease(t,cue,reveal_duration(cue,len,0.32_f32.min(len*0.2)))};
      svgr!(<text x="540" y={y+23.*(1.-p)} font-family={style::SANS} font-size={size} fill={if i==0{PAPER}else{"#bce3cd"}} text-anchor="middle" opacity={p}>{v.as_str()}</text>)
   }).collect::<Vec<_>>();
                svgr!(<g>{heading}{labels}</g>)
            }
            "tree" => {
                let size = (856. / name.chars().count().max(1) as f32).min(72.);
                svgr!(<g><path d="M165 218V153H203L217 166H254V218Z M165 180H254 M209 268V567Q209 608 250 608H302" fill="none" stroke={FOREST} stroke-width="6" stroke-linejoin="round"/>
              <text x="294" y="211" font-size="68" font-family={style::SANS} fill={INK} font-weight="700" letter-spacing="-3">"Repository"</text>
              <rect x="311" y="536" width={665.*p} height="144" rx="16" fill={MINT}/>
              <path d="M341 572H381L399 590V644H341Z M381 572V590H399M352 608H386M352 623H376" fill="none" stroke={FOREST} stroke-width="5"/>
              <text x="428" y={608.+size*0.34} font-family={style::SANS} font-size={size} fill={FOREST}>{name}</text></g>)
            }
            _ => phrase(name, 429., 144., PAPER, t),
        }
    }
}
