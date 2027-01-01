// Native comparison adapters for four Rust libraries. Build one cfg per executable.
use std::io::{self, Read, Write};
use std::time::{Instant, SystemTime, UNIX_EPOCH};

const NOW_MS: u128 = 1_768_478_400_000;

#[cfg(pelago)]
fn renderer() -> impl Fn(&str) -> String {
    let options = pelago::RenderOptions { raw: true, ..Default::default() };
    move |text| pelago::render(text, &options).expect("Pelago rejected input").svg
}

#[cfg(hexuria)]
fn renderer() -> impl Fn(&str) -> String {
    |text| pele::render(text).expect("Hexuria rejected input").svg
}

#[cfg(subset)]
fn renderer() -> impl Fn(&str) -> String {
    let options = pele::RenderOptions::default();
    move |text| pele::render(text, &options).expect("pele-rs rejected input").svg
}

#[cfg(pelers)]
fn renderer() -> impl Fn(&str) -> String {
    let options = pelers::RenderOptions { now: Some(NOW_MS as f64), ..Default::default() };
    move |text| {
        let model = pelers::parse(text).expect("Pelers rejected input");
        pelers::render_with(&model, &options).expect("Pelers failed to render").svg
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
    assert_eq!(SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_millis(), NOW_MS);
    let args: Vec<_> = std::env::args().skip(1).collect();
    let verify = args == ["--verify"];
    assert!(args.is_empty() || verify, "usage: worker [--verify]");
    let texts = sources()?;
    let draw = renderer();
    if verify {
        let mut out = io::BufWriter::new(io::stdout().lock());
        for text in &texts {
            let svg = draw(text);
            assert!(!svg.is_empty(), "Empty SVG");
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
            let svg = draw(text);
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
