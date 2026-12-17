# MoveLess · When does a measurement change a decision?

[Interactive trials](https://jtzach.github.io/3D-pedestrian-vision/#vision) · [Task text](task.txt) · [Input images](panels/) · [Astra answers](astra.json) · [Qwen log](qwen.json)

The geometry comes from four validation layouts in [Bucher and Armeni's SSR-3DFRONT](https://huggingface.co/datasets/gradient-spaces/SSR-3DFRONT). I rendered each object's recorded solid bounding box, including hanging lights, with an orthographic camera. Models received images of these solids. No original meshes, photographs or depth maps are used. The lane positions and task constraints are synthetic.

## What happened

| Model and set | 3D only | Add an unlabelled section | Add the section with measurements |
|---|---:|---:|---:|
| GPT-6.3 Astra · A–H | 15/16 | 14/16 | 16/16 |
| GPT-6.2 Astra · A–H | 16/16 | 16/16 | 16/16 |
| GPT-6.3 Astra · I–P | 13/16 | 15/16 | 16/16 |
| GPT-6.2 Astra · I–P | 10/16 | 16/16 | 16/16 |
| Qwen3.5 2B · A–H | 4/16 | — | 4/16 |

These are exploratory counts. The two sets share rooms and the two answers on each panel share an image. The side-only comparison was added after the initial comparison. Qwen proposed a nonzero slide in all five infeasible cases on the first set, both with and without measurements. Do not treat 32 questions as 32 independent rooms or the results as estimates of performance on new buildings.

- **A protected route can be lost.** [Panel L](panels/L.png) allows a continuous slide from 11 to 14 cm. Neither 10 nor 15 cm fits. Both Astra models proposed 15 cm at both heights. The move takes 1 cm from the protected corridor. Shifting the target by 1 cm in [O](panels/O.png) makes 10 cm feasible. That difference projects to about 1.1 pixels. Finer command steps would also change the result.
- **A correct note can accompany two wrong commands.** In [D with a section](panels/D-side.png), GPT-6.3 Astra described the correct low and high outcomes, but returned them in reverse order. We score the two explicit answer fields as given. The note does not override them.
- **A small slide can leave a residual obstruction.** In [G](panels/G.png), GPT-6.3 Astra returned 10 cm for the shorter profile. It takes 12 cm to clear the target and the first allowed command is 15 cm. The taller profile also intersects a fixed overhead light.

Of the 64 Astra decisions from 3D views alone, ten were incorrect. Six would obstruct the protected strip and four would fail to free the target. Neither model gave a feasible command for a case with an overhead obstruction in that condition. Adding an unlabelled projected section changed nine wrong answers to correct answers and two correct answers to wrong answers. The measured version produced correct decisions on all trials. These results motivate an experiment on choosing a useful measurement. They cannot establish why a model produced a given answer.

## Protocol

1. Select the zero-based validation rows 777, 1176, 1237 and 1288. Read the bottom-centre position, upright rotation, three dimensions and room boundaries. Snap the nearly cardinal rotations to the nearest quarter turn. Preserve the hanging objects' bottom heights. All lane coordinates in [build.py](build.py) are already swept extents. A lane is a solid rectangular volume along a straight journey.
2. Move the designated object along the indicated axis. Minimize the command from 0 to 45 cm in multiples of 5. The entire slide must avoid fixed furniture and stay in the room. Open the target while preserving the other strip when present. Boundary contact is allowed. Only movement of the object is considered during installation. A person need not occupy either lane until installation ends.
3. Use a target height of 120 cm and then 175 cm. In C, F, J and M, keep height at 175 cm and switch from exact placement to ±3 cm uncertainty for nonzero commands. The protected strip is 120 cm high. Require every permitted final position to work. X means no command in this finite action set. No test in this selection has a zero-move optimum.
4. The first eight panels are designed examples. After seeing those outcomes, construct the exploratory follow-up with pairs I/N and K/P differing by a 3 cm target shift, L/O by a 1 cm target shift, and J/M by a 1 cm protected-lane shift. No samples are withheld from the report. This probes sensitivity and does not test transfer.
5. In the 3D condition each panel shows an oblique room rendering, a 10 cm floor grid, lanes and the two profiles. The section projects obstacles along the travel axis into a perpendicular plane. It supplies privileged geometry that a single camera might not see. The measured condition adds numeric intervals, heights, and an assurance about irrelevant solids. There is no active camera choice here.
6. For [GPT-6.3 Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra) and [GPT-6.2 Astra](https://developers.openai.com/api/docs/models/gpt-6.2-astra), one fresh Codex agent context per model, set and condition was requested at medium effort. Each was instructed to display only the eight assigned images in letter order, without using other files, pixel processing or external help, then apply [task.txt](task.txt) independently and return a JSON mapping by letter. The responses are transcribed as received with formatting normalized. These are agent runs, with no immutable API snapshot or sampling seed available. This is instructional blinding, with no separately audited access logs. The recorded notes are short model explanations.
7. [Qwen3.5 2B](https://ollama.com/library/qwen3.5:2b) ran locally on the first set, 3D and measured only, with one image per request, thinking disabled, JSON format, temperature and seed zero. See [settings and final answers](qwen.json). The input batching, model size and inference protocols differ. The local run is a separate baseline.
8. Score the exact minimum or correct rejection on each question. We score one sample per condition and keep the original answers when the accompanying note contradicts them. The browser shows the model input above an interactive explanatory section. The slider and checker were not given to the models.

## Reproduce the checks

From this directory use Python 3.11 with NumPy and PyArrow installed. The [download helper](../moveless-pilot/get_data.py) pins the public validation revision and digest. Review the [dataset terms](https://huggingface.co/datasets/gradient-spaces/SSR-3DFRONT/blob/main/README.md#license) before use. The original source records and mesh assets are excluded.

```sh
python -B ../moveless-pilot/get_data.py
python -B verify.py ../moveless-pilot/ssr-val.parquet
python -B score.py ../moveless-pilot/ssr-val.parquet
```

The two geometry programs use separate specifications and coordinate systems. One works in route-aligned centimetres and the other uses world-axis millimetres. They check intersections of swept boxes and continuous final-placement envelopes. They share the cuboid assumption. The scorer compares all valid commands, checks the reduced cross-section explanation against the full geometry, audits input hashes and verifies the published viewer data. Run with assertions enabled.

To render independently, create an output directory outside the site. With Node.js, Playwright and Chromium installed, run the following using your own output paths. The optional CHROME environment variable specifies the browser executable. Browser rasterization and fonts can change pixel hashes. The committed PNGs are the experimental inputs.

```sh
python -B build.py ../moveless-pilot/ssr-val.parquet rooms.json
node render.cjs rooms.json output
```

To rerun the local model, place copies of the original A–H PNGs, their measured versions and task.txt in a fresh directory. With Ollama and the indicated model installed, run `python -B qwen.py path/to/directory`. This starts and stops its own loopback server and records a local checkpoint. To reproduce the Astra protocol, use the named models in fresh contexts with the instructions in step 6. Re-running a model can give different outputs. Re-scoring the included responses needs no inference account.

## Credits

Martin JJ. Bucher and Iro Armeni, [ReSpace](https://arxiv.org/abs/2506.02459). Huan Fu and colleagues, [3D-FRONT](https://arxiv.org/abs/2011.09127) and [3D-FUTURE](https://arxiv.org/abs/2009.09633). MoveLess is an independent research proposal.
