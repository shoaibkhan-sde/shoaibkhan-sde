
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
  };
}

async function updateSvg(path, stats) {
  let svg = await readFile(path, "utf8");

  const replacements = {
    "__FOLLOWERS__": stats.followers,
    "__REPOS__": stats.repos,
    "__STARS__": stats.stars,
  };

  for (const [placeholder, value] of Object.entries(replacements)) {
    if (!svg.includes(placeholder)) {
      throw new Error(`${placeholder} not found in ${path}`);
    }

    svg = svg.replaceAll(placeholder, String(value));
  }

  await writeFile(path, svg);
  console.log(`Updated ${path}`);
}

async function main() {
  const stats = await getStats();

  console.log("Latest GitHub statistics:", stats);

  await updateSvg("assets/dark_mode.svg", stats);
  await updateSvg("assets/light_mode.svg", stats);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
