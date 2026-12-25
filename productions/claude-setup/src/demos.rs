use fframes::{Svgr, svgr};
use std::fmt::Write;
use studio_motion::*;

pub fn permissions<'a>(t: f32) -> Svgr<'a> {
    if t < 28.52 {
        let head = title("Saved rules", 464., 112., WHITE, 1.);
        let screen = terminal(
            "Claude Code",
            "/permissions",
            ["Allow", "Bash(git push *)", "Bash(npm test)"],
            t - 25.13,
            0.5,
            Some((1, ease(t, 26.57, 0.45))),
        );
        let note = title(
            "The wildcard matters.",
            1460.,
            62.,
            WHITE,
            ease(t, 27.08, 0.35),
        );
        return svgr!(<g>{head}{screen}{note}</g>);
    }
    let slide = ease(t, 30.12, 0.64);
    let cmd = title("git push --force", 550., 96., INK, ease(t, 28.52, 0.3));
    let current = 540. + 284. * slide;
    let old = format!("translate(824 {})", 978. + 225. * slide);
    let chain = format!("M255 978H{current}");
    let note = title(
        "Their commit",
        774.,
        58.,
        INK,
        ease(t, 28.8, 0.36) * (1. - slide),
    );
    let result = title("History rewritten.", 1420., 76., INK, slide);
    let branch = wire((540., 933.), (824., 753.), ramp(t, 29.32, 0.52), INK);
    let new_y = 753. + 225. * slide;
    svgr!(<g>{cmd}{note}
        <path d="M540 978H824" stroke={INK} stroke-width="4" stroke-dasharray="12 10" opacity={1.-slide}/>
        <path d={chain} stroke={INK} stroke-width="5"/>
        <g fill={PAPER} stroke={INK} stroke-width="5">
        <circle cx="255" cy="978" r="45"/><circle cx="540" cy="978" r="45"/>
        <g transform={old} opacity={1.-0.78*slide}><circle r="45"/><path d="M-15 -15L15 15M-15 15L15 -15" opacity={slide}/></g></g>
        <g opacity={ease(t,29.22,0.28)*(1.-slide)}>{branch}</g>
        <circle cx="824" cy={new_y} r="45" opacity={ease(t,29.88,0.23)} fill={INK}/>
        {result}</g>)
}

pub fn sandbox<'a>(t: f32) -> Svgr<'a> {
    let h = title("Sandbox", 409., 114., INK, 1.);
    let p = ease(t, 34.23, 1.04);
    let mut hatch = String::new();
    for i in 0..24 {
        let x = 585 + i * 14;
        write!(hatch, "M{x} 1270l-44 44").unwrap();
    }
    let command = node("npm test", 540., 695., 426., ease(t, 33.88, 0.39), false);
    let child = node(
        "Child process",
        540.,
        978.,
        475.,
        ease(t, 35.34, 0.35),
        true,
    );
    let folder = node("./project", 310., 1230., 340., ease(t, 36.7, 0.42), true);
    let site = node(
        "other.example",
        748.,
        1460.,
        400.,
        ease(t, 38.64, 0.36),
        true,
    );
    let a = wire((540., 754.), (540., 919.), ramp(t, 34.87, 0.65), INK);
    let b = wire((454., 1037.), (310., 1171.), ramp(t, 36.67, 0.7), INK);
    let c = wire((630., 1037.), (748., 1282.), ramp(t, 38.57, 0.7), INK);
    let boundary = format!("{} 5000", p * 3400.);
    svgr!(<g>{h}
      <rect x="96" y="533" width="888" height="815" rx="43" stroke={INK} fill="none" stroke-width="4" stroke-dasharray={boundary}/>
      <rect x="103" y="540" width="874" height="801" rx="41" stroke={INK} fill="none" stroke-width="2" opacity={0.27*p}/>
      <g opacity={ease(t,34.89,0.25)}>{a}</g>
      <g opacity={ease(t,36.57,0.26)}>{b}</g>
      <g opacity={ease(t,38.51,0.3)}>{c}<path d={hatch} stroke={INK} stroke-width="3" opacity="0.5"/></g>
      {command}{child}{folder}{site}
      <path d="M408 1230l13 15 28 -33" stroke={INK} stroke-width="8" stroke-linecap="round" fill="none" opacity={ease(t,37.42,0.2)}/>
      <g transform="translate(748 1291)" opacity={ease(t,39.21,0.19)}><circle r="42" fill={INK}/><path d="M-15 -15L15 15M-15 15L15 -15" stroke={WHITE} stroke-width="7" stroke-linecap="round"/></g>
    </g>)
}

pub fn test_first<'a>(t: f32) -> Svgr<'a> {
    let heading = title("Before the edit", 453., 91., WHITE, 1.);
    let ui = terminal(
        "Claude Code",
        "Write a test first.",
        ["On update:", "Keep existing users", "signed in."],
        t - 42.71,
        0.8,
        Some((0, ease(t, 44.4, 0.52))),
    );
    svgr!(<g>{heading}{ui}</g>)
}

fn account<'a>(label: &'a str, top: f32, failed: bool, p: f32) -> Svgr<'a> {
    let text = if failed { "Signed out" } else { "Signed in" };
    let symbol = if failed {
        "M-23 -23L23 23M23 -23L-23 23"
    } else {
        "M-28 0l19 20 38 -44"
    };
    let state = svgr!(<g opacity={p}><g transform="translate(262 166)">
      <circle r="68" fill={INK}/><path d={symbol} fill="none" stroke={WHITE} stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
    </g><text x="390" y="191" font-family="Inter" font-weight="700" letter-spacing="-4" font-size="78" fill={INK}>{text}</text></g>);
    browser(label, top, 324., state)
}

pub fn sessions<'a>(t: f32, review: bool) -> Svgr<'a> {
    let start = if review { 68.50 } else { 46.11 };
    let change = if review { 69.94 } else { 48.15 };
    let show = if review { 70.71 } else { 51.18 };
    let fixed = ramp(t, 73.33, 0.34);
    let top = account(
        if review {
            "Before refresh"
        } else {
            "Before update"
        },
        385.,
        false,
        ease(t, start, 0.35),
    );
    let next = account(
        if review {
            "After refresh"
        } else {
            "After update"
        },
        1064.,
        review && t < 73.5,
        ease(t, show, 0.31) * (1. - 4. * fixed * (1. - fixed)),
    );
    let p = ease(t, change, 0.52);
    let dot = wire((540., 810.), (540., 1064.), ramp(t, change, 0.89), INK);
    let head = title(
        if review {
            if t < 73.5 {
                "Refresh the page"
            } else {
                "After the fix"
            }
        } else {
            "Login test"
        },
        282.,
        78.,
        INK,
        ease(t, start, 0.4),
    );
    let note = if review {
        title(
            if t < 73.5 {
                "Bug found."
            } else {
                "Regression test passed."
            },
            1582.,
            61.,
            INK,
            ease(t, 71.35, 0.24),
        )
    } else {
        title("Still signed in?", 1582., 69., INK, ease(t, 49.71, 0.38))
    };
    let unknown = title("?", 1375., 145., INK, p * (1. - ease(t, show - 0.17, 0.18)));
    svgr!(<g>{head}{top}<g opacity={p}>{dot}{next}</g>{unknown}{note}</g>)
}

pub fn hook<'a>(t: f32) -> Svgr<'a> {
    let (rows, n, at) = if t < 60. {
        (
            ["Stop hook", "Running session test", "FAIL  ·  signed out"],
            2,
            58.12,
        )
    } else if t < 61.91 {
        (["exit 2", "Send error to Claude", "Retrying..."], 1, 60.2)
    } else {
        (
            ["Session restored", "PASS  ·  signed in", "Next check: CI"],
            1,
            62.03,
        )
    };
    let h = title(
        if t < 60. {
            "Stop hook"
        } else if t < 61.91 {
            "Try again."
        } else {
            "Test passed."
        },
        470.,
        101.,
        WHITE,
        1.,
    );
    let term = terminal(
        "Claude Code",
        "npm test",
        rows,
        t - 55.82,
        0.34,
        Some((n, ease(t, at, 0.4))),
    );
    let left = node("Test", 313., 1500., 264., ease(t, 57.06, 0.32), true);
    let right = node("Claude", 767., 1500., 264., ease(t, 57.27, 0.32), true);
    let p = ramp(t, 60.07, 1.1);
    let q = ramp(t, 61.23, 1.06);
    svgr!(<g>{h}{term}
        <g opacity={ease(t,57.1,0.4)}><path d="M445 1480H635M445 1520H635" stroke={WHITE} opacity="0.46" stroke-width="3"/>
        <circle cy="1480" cx={445.+190.*p} r="10" fill={WHITE}/>
        <circle cy="1520" cx={635.-190.*q} r="10" fill={WHITE}/></g>{left}{right}</g>)
}

pub fn reviewer<'a>(t: f32) -> Svgr<'a> {
    let head = title("Fresh session", 489., 104., INK, 1.);
    let a = node("Change", 540., 757., 385., ease(t, 65.72, 0.28), true);
    let b = node(
        "New reviewer",
        540.,
        1104.,
        454.,
        ease(t, 66.51, 0.37),
        false,
    );
    let edge = wire((540., 816.), (540., 1045.), ramp(t, 65.9, 0.92), INK);
    let action = title("Check the login flow", 1432., 66., INK, ease(t, 67.09, 0.4));
    svgr!(<g>{head}{edge}{a}{b}{action}</g>)
}
