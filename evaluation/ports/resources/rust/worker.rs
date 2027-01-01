// Native Rust comparisons, same framing and timing as probes/worker.rs.
use std::io::{self, Read, Write};
use std::sync::atomic::{AtomicUsize, Ordering};
#[cfg(feature = "limurs")]
use std::time::Duration;
use std::time::{Instant, SystemTime, UNIX_EPOCH};

const NOW_MS: u64 = 1_768_478_400_000;

#[cfg(feature = "rune")]
fn renderer() -> impl Fn(&str) -> Result<String, pele_core::RenderError> {
    |text| pele_core::render(text).map(|rendered| rendered.svg)
}

#[cfg(feature = "fermaid")]
fn renderer() -> impl Fn(&str) -> Result<String, fermaid::Error> {
    let options = fermaid::RenderOptions {
        now: Some(NOW_MS as f64),
        ..Default::default()
    };
    move |text| fermaid::render(text, &options).map(|rendered| rendered.svg)
}

#[cfg(feature = "nexmoe")]
fn renderer() -> impl Fn(&str) -> Result<String, pele_rs::Error> {
    let options = pele_rs::RenderOptions {
        now: Some(NOW_MS as f64),
        ..Default::default()
    };
    move |text| pele_rs::render(text, &options).map(|rendered| rendered.svg)
}

#[cfg(feature = "typst")]
fn renderer() -> impl Fn(&str) -> Result<String, pele_rs::PeleError> {
    let options = pele_rs::RenderOptions {
        now: Some(NOW_MS as f64),
        time_zone: Some("UTC".into()),
        ..Default::default()
    };
    move |text| pele_rs::render(text, &options).map(|rendered| rendered.svg)
}

#[cfg(feature = "limurs")]
fn renderer() -> impl Fn(&str) -> Result<String, limu::Error> {
    let options = limu::layout::Options {
        now: Some(UNIX_EPOCH + Duration::from_millis(NOW_MS)),
        ..Default::default()
    };
    let svg = limu::scene::svg::Options::default();
    move |text| {
        let scene = limu::layout(text, &options)?;
        Ok(limu::scene::svg::render(&scene, &svg))
    }
}

fn sources() -> io::Result<Vec<String>> {
    let mut input = io::stdin().lock();
    let mut result = Vec::new();
    let mut size = [0u8; 4];
    while input.read(&mut size[..1])? != 0 {
        input.read_exact(&mut size[1..])?;
        let mut bytes = vec![0; u32::from_le_bytes(size) as usize];
        input.read_exact(&mut bytes)?;
        result.push(String::from_utf8(bytes).expect("Non-UTF8 input"));
    }
    assert!(!result.is_empty(), "Empty workload");
    Ok(result)
}

fn main() -> io::Result<()> {
    let clock = SystemTime::now().duration_since(UNIX_EPOCH).unwrap();
    assert_eq!(clock.as_millis(), u128::from(NOW_MS));
    let args: Vec<_> = std::env::args().skip(1).collect();
    let verify = args == ["--verify"];
    let corpus = args == ["--corpus"];
    assert!(args.is_empty() || verify || corpus, "usage: worker [--verify|--corpus]");
    let texts = sources()?;
    let draw = renderer();
    if verify || corpus {
        // A panic aborts the run, never becoming an ordinary rejection.
        static FRAME: AtomicUsize = AtomicUsize::new(0);
        let report = std::panic::take_hook();
        std::panic::set_hook(Box::new(move |info| {
            eprintln!("Rust worker failed on frame {} (1-based)", FRAME.load(Ordering::Relaxed));
            report(info);
        }));
        let mut out = io::BufWriter::new(io::stdout().lock());
        for (i, text) in texts.iter().enumerate() {
            FRAME.store(i + 1, Ordering::Relaxed);
            let svg = match draw(text) {
                Ok(svg) => {
                    assert!(svg.starts_with("<svg"), "Missing SVG root element");
                    svg
                }
                Err(_) if corpus => String::new(),
                Err(err) => panic!("Renderer rejected input: {err:?}"),
            };
            out.write_all(&u32::try_from(svg.len()).unwrap().to_le_bytes())?;
            out.write_all(svg.as_bytes())?;
        }
        return out.flush();
    }
    let mut times = [0.0; 7];
    let mut expected = 0;
    for pass in 0..(3 + times.len()) {
        let mut total = 0;
        let start = Instant::now();
        for text in &texts {
            let svg = draw(text).expect("Renderer rejected input");
            assert!(!svg.is_empty(), "Empty SVG");
            total += svg.len();
        }
        let elapsed = start.elapsed().as_secs_f64() * 1000.0;
        if pass == 0 {
            expected = total;
        }
        assert_eq!(total, expected, "SVG length changed");
        if pass >= 3 {
            times[pass - 3] = elapsed;
        }
    }
    println!("{{\"times\":{:?},\"bytes\":{}}}", times, expected);
    Ok(())
}
#[cfg(feature = "zebra")]
fn renderer() -> impl Fn(&str) -> Result<String, zebra_mermaid::Error> {
    let options = zebra_mermaid::RenderOptions {
        now: Some(NOW_MS as f64),
        ..Default::default()
    };
    move |text| zebra_mermaid::render(text, &options).map(|rendered| rendered.svg)
}
