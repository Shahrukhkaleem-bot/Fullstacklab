# Quiz #01 - Echo Atlas

**Roll number: 241828**

- [Submission ZIP](241828.zip)
- [PDF technical report and completed exhibit](EchoAtlas/output/pdf/241828-EchoAtlas-Report.pdf)
- [Project source and build instructions](EchoAtlas/README.md)
- [Technical notes](EchoAtlas/NOTES.md)
- [Hand-derived examples](EchoAtlas/docs/HAND-TRACE.md)
- [Viewport, keyboard and print evidence](EchoAtlas/evidence/)

From this folder, use Node.js 22 LTS:

```sh
cd EchoAtlas
npm test
npm run build -- fixtures/occupied.json
```

Open `EchoAtlas/dist/index.html` directly in a browser. No package installation,
server or browser scripting is required. The test suite covers 250 reproducible
generated archives and a billion-tick sparse archive.

The generated `dist` directory and installed dependencies are excluded from the
repository and submission ZIP. The commands above recreate the exhibit locally.
