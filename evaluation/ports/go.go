// Build from a pele-go checkout so this probe uses its own module.
package main

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	pele "github.com/Broderick-Westrope/pele-go"
	_ "github.com/Broderick-Westrope/pele-go/all"
	"os"
	"time"
)

func main() {
	in := bufio.NewScanner(os.Stdin)
	in.Buffer(make([]byte, 4096), 1048576)
	out := json.NewEncoder(os.Stdout)
	out.SetEscapeHTML(false)
	for in.Scan() {
		var q struct {
			Source string
			Now    int64
		}
		if e := json.Unmarshal(in.Bytes(), &q); e != nil {
			panic(e)
		}
		draw, err := pele.Render(context.Background(), q.Source, pele.Options{Now: time.UnixMilli(q.Now)})
		if err != nil {
			var refusal *pele.Error
			if !errors.As(err, &refusal) {
				panic(err)
			}
			if e := out.Encode(map[string]any{"error": refusal.Code}); e != nil {
				panic(e)
			}
		} else if e := out.Encode(map[string]string{"svg": draw.SVG}); e != nil {
			panic(e)
		}
	}
	if e := in.Err(); e != nil {
		panic(e)
	}
}
