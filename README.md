# Resource World

A curated academic archive that organises notes, textbooks, and study links by department — designed and developed by **Vaibhav Tiwari**.

## Live sites

- **Cloudflare:** <https://resource-world.vaibhavtiwari2702.workers.dev/>
- **GitHub Pages:** <https://vaibhavtiwari2702-spec.github.io/resource-world/resource-hub/>

## Features

- **10 department shelves:** First Year, Computer Science & Engineering, Electronics & Communication Engineering, Electrical Engineering, Civil Engineering, Mechanical Engineering, Information Technology, Artificial Intelligence, Data Science, and Previous Year Questions.
- **Built-in resources:** 1st Year Resources (Google Drive), Assignment – BME (bundled PDF), and IET RMLAU PYQs (Google Drive).
- **Owner sign-in gate:** adding, editing, and deleting resources asks for the owner credentials. This is a client-side gate only — resources you add are stored in your own browser's LocalStorage.
- **Live clock** in the header showing the local weekday, date, and time.
- **Design:** deep forest palette, brass accents, a library-photo hero, large department headings, and animated 3D department boxes (disabled for users who prefer reduced motion).
- Zero build step — plain HTML, CSS, and JavaScript, with Google Fonts as the only external dependency.

## Run locally

```cmd
cd resource-world
python -m http.server 8000
```

Open <http://localhost:8000/resource-hub/>.

## Project structure

```text
resource-hub/
├── index.html
├── styles.css
├── app.js
├── data.js
└── assets/
    ├── Assignment-BME.pdf
    └── library.jpg
```

## Credits

Designed & developed by **Vaibhav Tiwari**.
