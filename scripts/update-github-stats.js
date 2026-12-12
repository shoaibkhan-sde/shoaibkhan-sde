
import { readFile, writeFile } from "node:fs/promises";

const username = "shoaibkhan-sde";

const headers = {
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
};

if (process.env.GITHUB_TOKEN) {
  headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
}

async function fetchGitHub(endpoint) {
  const response = await fetch(`https://api.github.com${endpoint}`, {
    headers,
  });

  if (!response.ok) {
    throw new Error(`GitHub API error: ${response.status}`);
  }

  return response.json();
}


function formatAccountAge(createdAt) {
  const created = new Date(createdAt);
  const now = new Date();

  let years = now.getUTCFullYear() - created.getUTCFullYear();

  const anniversary = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      created.getUTCMonth(),
      created.getUTCDate()
    )
  );

  if (now < anniversary) {
    years--;
  }

  const lastAnniversary = new Date(
    Date.UTC(
      created.getUTCFullYear() + years,
      created.getUTCMonth(),
      created.getUTCDate()
    )
  );

  const days = Math.floor(
    (now - lastAnniversary) / (1000 * 60 * 60 * 24)
  );

  return `${years} year${years === 1 ? "" : "s"}, ${days} days`;
}


async function getStats() {
  const user = await fetchGitHub(`/users/${username}`);

  let repos = [];
  let page = 1;

  while (true) {
    const batch = await fetchGitHub(
      `/users/${username}/repos?per_page=100&page=${page}&type=owner`
    );

    repos.push(...batch);

    if (batch.length < 100) break;
    page++;
  }

  const stars = repos.reduce(
    (total, repo) => total + repo.stargazers_count,
    0
  );

  return {
    followers: user.followers,
    repos: user.public_repos,
    stars,
    uptime: formatAccountAge(user.created_at),
  };
}

async function updateSvg(path, stats) {
  let svg = await readFile(path, "utf8");

  const replacements = [
    ["__UPTIME__", ". Uptime:", stats.uptime],
    ["__REPOS__", ". Repos:", stats.repos],
    ["__STARS__", ". Stars:", stats.stars],
    ["__FOLLOWERS__", ". Followers:", stats.followers],
  ];

  for (const [placeholder, label, value] of replacements) {
    if (svg.includes(placeholder)) {
      svg = svg.replaceAll(placeholder, String(value));
      continue;
    }

    const labelIndex = svg.indexOf(label);
    const labelEnd = svg.indexOf("</tspan>", labelIndex);
    const fillerEnd = svg.indexOf("</tspan>", labelEnd + 8);
    const valueTagStart = svg.indexOf("<tspan", fillerEnd + 8);
    const valueStart = svg.indexOf(">", valueTagStart) + 1;
    const valueEnd = svg.indexOf("</tspan>", valueStart);

    if (
      labelIndex === -1 ||
      labelEnd === -1 ||
      fillerEnd === -1 ||
      valueTagStart === -1 ||
      valueStart === 0 ||
      valueEnd === -1
    ) {
      throw new Error(`${placeholder} or ${label} value not found in ${path}`);
    }

    const currentValue = svg.slice(valueStart, valueEnd);
    const whitespace = currentValue.match(/^(\s*)(.*?)(\s*)$/);
    const updatedValue = `${whitespace[1]}${value}${whitespace[3]}`;
    svg = `${svg.slice(0, valueStart)}${updatedValue}${svg.slice(valueEnd)}`;
  }

  await writeFile(path, svg);
  console.log(`Updated ${path}`);
}

async function main() {
  const stats = await getStats();

  console.log("Latest GitHub statistics:", stats);

  await updateSvg("assets/dark_mode.svg", stats);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
