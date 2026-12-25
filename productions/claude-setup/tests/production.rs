use studio_motion::{Population, ease, ramp};

#[test]
fn populations_count_individual_requests() {
    for (total, selected, columns) in [(1053, 910, 39), (1053, 937, 39), (60, 45, 10)] {
        let field = Population {
            total,
            selected,
            columns,
        };
        assert_eq!(field.count(-0.01), 0);
        assert_eq!(field.count(1.), selected);
        assert_eq!(field.count(1.1), selected);
        assert_eq!(field.count(0.5), (selected as f32 * 0.5).round() as usize);
    }
}
#[test]
fn transitions_land_on_their_cues() {
    for curve in [ramp, ease] {
        assert_eq!(curve(0., 1., 2.), 0.);
        assert_eq!(curve(3., 1., 2.), 1.);
        assert_eq!(curve(4., 1., 2.), 1.);
    }
}

#[test]
fn subtitles_cover_every_spoken_word_in_order() {
    let script = include_str!("../script.txt");
    let captions = include_str!("../claude-setup.srt");
    let mut words = Vec::new();
    let mut end = "00:00:00,000";
    for (i, cue) in captions.trim().split("\n\n").enumerate() {
        let mut lines = cue.lines();
        assert_eq!(lines.next().unwrap().parse::<usize>().unwrap(), i + 1);
        let (from, to) = lines.next().unwrap().split_once(" --> ").unwrap();
        assert!(end <= from && from < to && to <= "00:01:17,200");
        end = to;
        words.extend(lines.flat_map(str::split_whitespace));
    }
    assert_eq!(words, script.split_whitespace().collect::<Vec<_>>());
}
