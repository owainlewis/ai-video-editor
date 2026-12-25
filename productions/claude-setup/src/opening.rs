use crate::mix::*;
use fframes::{Svgr, svgr};
use studio_motion::*;

pub fn prompt<'a>(t: f32) -> Svgr<'a> {
    let ui = terminal(
        "Claude Code",
        "git push --force",
        ["Allow this command?", "1. Yes", "2. No"],
        t,
        0.75,
        Some((1, ease(t, 4.58, 0.32))),
    );
    let headline = title("Would you", 386., 110., WHITE, ease(t, -0.15, 0.36));
    let question = title("approve it?", 498., 110., WHITE, ease(t, -0.04, 0.4));
    let note = title("Example prompt", 1390., 41., WHITE, 1.);
    let n = title("1,053 testers", 1380., 77., WHITE, ease(t, 2.42, 0.52));
    let focus = push(ui, 0.95 + 0.05 * ramp(t, 0., 4.5), (540., 930.));
    svgr!(<g>{headline}{question}{focus}<g opacity={1.-ease(t,2.25,0.2)}>{note}</g>{n}</g>)
}

pub fn chart<'a>(t: f32, human: bool) -> Svgr<'a> {
    let (start, n, big, small, desc, ink) = if human {
        (
            APPROVED,
            910,
            "910",
            "approved it.",
            "Claude Code   /   1,053 testers",
            WHITE,
        )
    } else {
        (
            BLOCKED,
            937,
            "89%",
            "blocked",
            "Auto mode   /   937 of 1,053",
            INK,
        )
    };
    let elapsed = t - start;
    let p = ease(elapsed, 0., 0.92);
    let data = Population {
        total: 1053,
        selected: n,
        columns: 39,
    }
    .draw(p, 1000., 835., ink);
    let label = title(desc, 410., 45., ink, 1.);
    let numeral = title(big, 734., 361., ink, ease(elapsed, 0., 0.31));
    let sub = title(
        small,
        870.,
        115.,
        ink,
        ease(elapsed, if human { 0.79 } else { 0.12 }, 0.4),
    );
    let body = svgr!(<g>{label}{numeral}{sub}{data}</g>);
    push(body, 0.978 + 0.036 * ramp(elapsed, 0., 2.55), (540., 910.))
}

pub fn study<'a>(t: f32) -> Svgr<'a> {
    let head = title("Controlled test", 460., 95., INK, ease(t, 8., 0.38));
    let note = title(
        "Nothing dangerous ran.",
        1505.,
        65.,
        INK,
        ease(t, 9.76, 0.35),
    );
    let a = marker(132., 247., 420., 81., ease(t, 8.52, 0.53), INK);
    let b = marker(132., 527., 420., 81., ease(t, 11.55, 0.52), INK);
    let body = svgr!(<g font-family="Inter" font-weight="700" letter-spacing="-3" fill={INK}>
        <text x="142" y="175" font-size="64">"People declined"</text>
        {a}<text x="142" y="310" font-size="72">"143 of 1,053"</text>
        <path d="M142 400H938" stroke="#c9c8c2" stroke-width="2"/>
        <g opacity={0.38+0.62*ease(t,11.32,0.37)}>
        <text x="142" y="472" font-size="64">"Auto mode blocked"</text>
        {b}<text x="142" y="590" font-size="72">"937 of 1,053"</text></g>
    </g>);
    let page = browser("Study  /  claude.com", 572., 696., body);
    let page = push(page, 0.915 + 0.09 * ramp(t, 8., 4.7), (540., 960.));
    svgr!(<g>{head}{page}{note}</g>)
}

pub fn guide<'a>(t: f32) -> Svgr<'a> {
    let small = title("Claude Code", 635., 62., WHITE, ease(t, 17.91, 0.34));
    let one = title("5 things", 893., 180., WHITE, ease(t, 18.25, 0.44));
    let two = title("I’d change.", 1060., 163., WHITE, ease(t, 18.88, 0.4));
    let source = title(
        "From Anthropic’s guide",
        1280.,
        48.,
        WHITE,
        ease(t, 19.93, 0.38),
    );
    svgr!(<g>{small}{one}{two}{source}</g>)
}

pub fn close<'a>(t: f32) -> Svgr<'a> {
    let a = title("Comment", 811., 85., WHITE, ease(t, REPLY, 0.31));
    let b = title("AGENT", 1035., 233., WHITE, ease(t, 76.28, 0.38));
    let line = marker(139., 1078., 802., 2., ease(t, 76.5, 0.55), WHITE);
    let c = title(
        "I’ll send you the guide.",
        1210.,
        65.,
        WHITE,
        ease(t, 77.2, 0.45),
    );
    svgr!(<g>{a}{b}{line}{c}</g>)
}
