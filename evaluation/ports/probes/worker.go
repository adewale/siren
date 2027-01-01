// Native comparison adapter for Broderick-Westrope/pele-go.
package main

import (
	"bufio"
	"context"
	"encoding/binary"
	"encoding/json"
	"io"
	"os"
	"time"

	pele "github.com/Broderick-Westrope/pele-go"
	_ "github.com/Broderick-Westrope/pele-go/all"
)

func sources() []string {
	input := bufio.NewReader(os.Stdin)
	var texts []string
	for {
		var size uint32
		if err := binary.Read(input, binary.LittleEndian, &size); err == io.EOF {
			break
		} else if err != nil {
			panic(err)
		}
		buf := make([]byte, size)
		if _, err := io.ReadFull(input, buf); err != nil {
			panic(err)
		}
		texts = append(texts, string(buf))
	}
	if len(texts) == 0 {
		panic("empty workload")
	}
	return texts
}

func main() {
	verify := len(os.Args) == 2 && os.Args[1] == "--verify"
	if len(os.Args) != 1 && !verify {
		panic("usage: go [--verify]")
	}
	texts := sources()
	options := pele.Options{Now: time.UnixMilli(1768478400000).UTC()}
	render := func(source string) string {
		result, err := pele.Render(context.Background(), source, options)
		if err != nil {
			panic(err)
		}
		if result.SVG == "" {
			panic("empty SVG")
		}
		return result.SVG
	}
	if verify {
		out := bufio.NewWriter(os.Stdout)
		for _, text := range texts {
			svg := render(text)
			if err := binary.Write(out, binary.LittleEndian, uint32(len(svg))); err != nil {
				panic(err)
			}
			if _, err := out.WriteString(svg); err != nil {
				panic(err)
			}
		}
		if err := out.Flush(); err != nil {
			panic(err)
		}
		return
	}
	var times [7]float64
	expected := 0
	for pass := -3; pass < len(times); pass++ {
		total := 0
		start := time.Now()
		for _, text := range texts {
			total += len(render(text))
		}
		ms := float64(time.Since(start).Nanoseconds()) / 1e6
		if pass == -3 {
			expected = total
		}
		if total != expected {
			panic("SVG length changed")
		}
		if pass >= 0 {
			times[pass] = ms
		}
	}
	if err := json.NewEncoder(os.Stdout).Encode(map[string]any{"times": times, "bytes": expected}); err != nil {
		panic(err)
	}
}
