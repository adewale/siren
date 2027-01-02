// The two arms call Zebra's actual public entry points. A cache hit returns
// an Arc. Consume the SVG through the shared reference, without cloning it.
use std::io::{self, Read, Write};
use std::time::{Instant, SystemTime, UNIX_EPOCH};
use zebra_mermaid::{render, RenderCache, RenderOptions};

const NOW: u128 = 1_768_478_400_000;

fn main() -> io::Result<()> {
    assert_eq!(SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_millis(), NOW);
    let args: Vec<_> = std::env::args().skip(1).collect();
    assert!(args.len() == 2 || (args.len() == 3 && args[2] == "--verify"));
    let verify = args.len() == 3;
    let mut cache = match args[0].as_str() {
        "direct" => None,
        "cached" => Some(RenderCache::new(1024, 8 << 20)),
        _ => panic!("Unknown arm"),
    };
    let options = RenderOptions { now: Some(NOW as f64), ..Default::default() };
    let mut input = io::stdin().lock();
    let mut sources = Vec::new();
    for _ in 0..522 {
        let mut size = [0u8; 4];
        input.read_exact(&mut size)?;
        let mut buf = vec![0; u32::from_le_bytes(size) as usize];
        input.read_exact(&mut buf)?;
        sources.push(String::from_utf8(buf).unwrap());
    }
    assert_eq!(input.read(&mut [0u8])?, 0);
    let mut times = Vec::with_capacity(7);
    let mut bytes = 0;
    let mut output = io::BufWriter::new(io::stdout().lock());
    for pass in 0..if verify { 1 } else { 10 } {
        let mut total = 0;
        let start = Instant::now();
        for source in &sources {
            let owned;
            let shared;
            let svg = if let Some(store) = &mut cache {
                shared = store.render(source, &options).unwrap();
                &shared.svg
            } else {
                owned = render(source, &options).unwrap();
                &owned.svg
            };
            total += svg.len();
            if verify {
                if let Some(store) = &mut cache {
                    assert_eq!(svg, &store.render(source, &options).unwrap().svg);
                }
                output.write_all(&u32::try_from(svg.len()).unwrap().to_le_bytes())?;
                output.write_all(svg.as_bytes())?;
            }
        }
        let ms = start.elapsed().as_secs_f64() * 1000.0;
        if pass == 0 { bytes = total; }
        assert_eq!(bytes, total);
        if pass >= 3 { times.push(ms); }
    }
    if let Some(store) = cache {
        let s = store.stats();
        let hits = if verify { 522 } else { 9 * 522 };
        assert_eq!((s.parse_hits, s.parse_misses), (hits, 522));
        assert_eq!((s.render_hits, s.render_misses, s.uncacheable), (hits, 522, 0));
        if !verify {
            writeln!(std::fs::OpenOptions::new().append(true).create(true).open(&args[1])?,
                "{} {} {} {} {}", s.parse_hits, s.parse_misses, s.render_hits, s.render_misses, s.uncacheable)?;
        }
    }
    if !verify { writeln!(output, "{{\"times\":{:?},\"bytes\":{}}}", times, bytes)?; }
    output.flush()
}
