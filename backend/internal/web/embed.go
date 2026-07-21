// Package web embeds the built React SPA so the Go binary can host it directly.
package web

import (
	"embed"
	"io/fs"
)

// distFS holds the contents of the Vite build output. The Docker build copies
// the real frontend/dist here before compiling; a placeholder index.html is
// committed so `go build` works without a prior frontend build.
//
//go:embed all:dist
var distFS embed.FS

// SPA returns the dist directory rooted so paths look like "index.html".
func SPA() fs.FS {
	sub, err := fs.Sub(distFS, "dist")
	if err != nil {
		panic(err)
	}
	return sub
}
