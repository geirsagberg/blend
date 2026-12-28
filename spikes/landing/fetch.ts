import { mkdir } from "node:fs/promises"

const assets = new URL("assets/", import.meta.url)
await mkdir(assets, { recursive: true })

async function download(name: string, url: string) {
  const file = Bun.file(new URL(name, assets))
  if (await file.exists()) return
  const response = await fetch(url, { headers: { "User-Agent": "asset-client" }, redirect: "error" })
  if (!response.ok) throw Error(`${url} returned ${response.status}`)
  await Bun.write(file, await response.arrayBuffer())
}

const root = "https://dl.polyhaven.org/file/ph-assets"
await download("sunset.hdr", `${root}/HDRIs/hdr/4k/citrus_orchard_road_puresky_4k.hdr`)
for (const [name, source] of Object.entries({
  stone: "concrete_floor_damaged_01",
  cast: "wood_textured_concrete",
  dust: "dirty_concrete",
  door: "wood_peeling_paint_weathered",
  steel: "rusty_metal_04",
  linen: "denim_fabric",
})) {
  await Promise.all(["diff", "nor_gl", "rough", ...(["stone","cast","dust"].includes(name) ? ["disp"] : [])].map(kind =>
    download(`${name}-${kind}-4k.jpg`, `${root}/Textures/jpg/4k/${source}/${source}_${kind}_4k.jpg`)))
}
