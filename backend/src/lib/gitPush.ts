import { PushParams, PushResult } from "@readmegen/shared";

async function createForkAndPR(
  owner: string,
  repo: string,
  branch: string,
  token: string,
  readmeContent: string,
  commitMessage: string,
  prBranchName: string
): Promise<PushResult> {
  const headers = {
    "Authorization": `Bearer ${token}`,
    "Content-Type": "application/json",
    "User-Agent": "readmegen-backend"
  };

  console.log(`[GitPush-Fork] Initiating automatic fork and PR flow for ${owner}/${repo}`);

  // 1. Get authenticated user's login username
  const userRes = await fetch("https://api.github.com/user", { headers });
  if (!userRes.ok) {
    const errText = await userRes.text();
    throw new Error(`Failed to retrieve authenticated GitHub user details: ${userRes.statusText} (${errText})`);
  }
  const userData = await userRes.json() as { login: string };
  const userLogin = userData.login;
  console.log(`[GitPush-Fork] Authenticated user resolved as: ${userLogin}`);

  // 2. Trigger fork on GitHub
  console.log(`[GitPush-Fork] Triggering fork of ${owner}/${repo} to ${userLogin}/${repo}`);
  const forkRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/forks`, {
    method: "POST",
    headers
  });
  if (!forkRes.ok && forkRes.status !== 202) {
    const errText = await forkRes.text();
    throw new Error(`Failed to trigger fork: ${forkRes.statusText} (${errText})`);
  }

  // 3. Wait for the fork to register on GitHub (forking is asynchronous)
  console.log(`[GitPush-Fork] Waiting 3 seconds for fork creation to complete...`);
  await new Promise(resolve => setTimeout(resolve, 3000));

  // 4. Check if README exists on the fork to get its SHA (if any)
  let existingSha: string | undefined = undefined;
  try {
    const fileRes = await fetch(
      `https://api.github.com/repos/${userLogin}/${repo}/contents/README.md?ref=${branch}`,
      { headers }
    );
    if (fileRes.status === 200) {
      const data = await fileRes.json() as { sha: string };
      existingSha = data.sha;
    }
  } catch (err) {
    console.warn("[GitPush-Fork] Error checking for existing README.md on fork:", err);
  }

  // 5. Create a new branch on the fork
  // First, get the latest commit SHA of the base branch of the fork
  const refRes = await fetch(
    `https://api.github.com/repos/${userLogin}/${repo}/git/ref/heads/${branch}`,
    { headers }
  );
  if (!refRes.ok) {
    const errText = await refRes.text();
    throw new Error(`Failed to read base branch ${branch} on fork: ${refRes.statusText} (${errText})`);
  }
  const refData = await refRes.json() as { object: { sha: string } };
  const baseSha = refData.object.sha;

  console.log(`[GitPush-Fork] Creating branch ${prBranchName} pointing to base commit ${baseSha} on fork`);
  const createBranchRes = await fetch(
    `https://api.github.com/repos/${userLogin}/${repo}/git/refs`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        ref: `refs/heads/${prBranchName}`,
        sha: baseSha
      })
    }
  );
  if (createBranchRes.status !== 201 && createBranchRes.status !== 422) {
    const errText = await createBranchRes.text();
    throw new Error(`Failed to create branch ${prBranchName} on fork: ${createBranchRes.statusText} (${errText})`);
  }

  // 6. Push README.md to the fork's new branch
  const encodedContent = Buffer.from(readmeContent, "utf-8").toString("base64");
  console.log(`[GitPush-Fork] Writing README.md to branch ${prBranchName} on fork`);
  const commitRes = await fetch(
    `https://api.github.com/repos/${userLogin}/${repo}/contents/README.md`,
    {
      method: "PUT",
      headers,
      body: JSON.stringify({
        message: commitMessage,
        content: encodedContent,
        branch: prBranchName,
        sha: existingSha
      })
    }
  );
  if (!commitRes.ok) {
    const errText = await commitRes.text();
    throw new Error(`Failed to commit README.md to fork: ${commitRes.statusText} (${errText})`);
  }

  // 7. Open Pull Request on the ORIGINAL repository
  console.log(`[GitPush-Fork] Opening Pull Request from ${userLogin}:${prBranchName} into ${owner}:${branch}`);
  const pullRes = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/pulls`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        title: commitMessage,
        head: `${userLogin}:${prBranchName}`,
        base: branch,
        body: "This README was generated automatically with developer-focused precision using [ReadmeGen](https://github.com/sa/Readmegen)."
      })
    }
  );

  if (!pullRes.ok) {
    const errorText = await pullRes.text();
    if (errorText.includes("A pull request already exists")) {
      const pullsRes = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/pulls?head=${userLogin}:${prBranchName}&base=${branch}`,
        { headers }
      );
      if (pullsRes.ok) {
        const pullsData = await pullsRes.json() as { html_url: string }[];
        if (pullsData.length > 0) {
          return {
            success: true,
            url: pullsData[0].html_url
          };
        }
      }
    }
    throw new Error(`Failed to open Pull Request on upstream repository: ${pullRes.statusText} (${errorText})`);
  }

  const prData = await pullRes.json() as { html_url: string };
  return {
    success: true,
    url: prData.html_url
  };
}

export async function pushReadme(params: PushParams): Promise<PushResult> {
  const {
    owner,
    repo,
    branch,
    token,
    readmeContent,
    commitMessage,
    openPR,
    prBranch: inputPrBranch
  } = params;

  const headers: Record<string, string> = {
    "Authorization": `Bearer ${token}`,
    "Content-Type": "application/json",
    "User-Agent": "readmegen-backend"
  };

  try {
    // 1. Check if README.md exists on the base branch to get its SHA (needed to update a file)
    let existingSha: string | undefined = undefined;
    try {
      const fileRes = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/contents/README.md?ref=${branch}`,
        { headers }
      );
      if (fileRes.status === 200) {
        const data = await fileRes.json() as { sha: string };
        existingSha = data.sha;
      }
    } catch (err) {
      console.warn("[GitPush] Error checking for existing README.md (continuing assuming new file):", err);
    }

    // Base64 encode contents
    const encodedContent = Buffer.from(readmeContent, "utf-8").toString("base64");

    if (!openPR) {
      // Direct Commit
      const commitRes = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/contents/README.md`,
        {
          method: "PUT",
          headers,
          body: JSON.stringify({
            message: commitMessage,
            content: encodedContent,
            branch,
            sha: existingSha
          })
        }
      );

      if (!commitRes.ok) {
        const errorText = await commitRes.text();
        throw new Error(`Failed to commit README.md directly to ${branch}: ${commitRes.statusText} (${errorText})`);
      }

      const fileUrl = `https://github.com/${owner}/${repo}/blob/${branch}/README.md`;
      return {
        success: true,
        url: fileUrl
      };
    } else {
      // Pipeline to Open Pull Request
      const prBranch = inputPrBranch || `docs-readme-${Date.now().toString().slice(-4)}`;

      // a. Retrieve latest commit SHA of base branch
      const refRes = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/git/ref/heads/${branch}`,
        { headers }
      );
      if (!refRes.ok) {
        const errorText = await refRes.text();
        throw new Error(`Failed to read base branch ${branch}: ${refRes.statusText} (${errorText})`);
      }
      const refData = await refRes.json() as { object: { sha: string } };
      const baseSha = refData.object.sha;

      // b. Create a new branch refs/heads/{prBranch} pointing to base SHA
      const createBranchRes = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/git/refs`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            ref: `refs/heads/${prBranch}`,
            sha: baseSha
          })
        }
      );
      if (createBranchRes.status === 422) {
        // Branch already exists, we will continue and overwrite on it
        console.warn(`[GitPush] Branch ${prBranch} already exists, attempting to overwrite.`);
      } else if (!createBranchRes.ok) {
        const errorText = await createBranchRes.text();
        throw new Error(`Failed to create branch ${prBranch}: ${createBranchRes.statusText} (${errorText})`);
      }

      // Check if file exists on this new branch
      let prBranchExistingSha = existingSha;
      if (createBranchRes.status === 422) {
        try {
          const prFileRes = await fetch(
            `https://api.github.com/repos/${owner}/${repo}/contents/README.md?ref=${prBranch}`,
            { headers }
          );
          if (prFileRes.status === 200) {
            const data = await prFileRes.json() as { sha: string };
            prBranchExistingSha = data.sha;
          }
        } catch (err) {
          // use existingSha from base branch
        }
      }

      // c. Write the README.md content to the newly created prBranch
      const commitRes = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/contents/README.md`,
        {
          method: "PUT",
          headers,
          body: JSON.stringify({
            message: commitMessage,
            content: encodedContent,
            branch: prBranch,
            sha: prBranchExistingSha
          })
        }
      );
      if (!commitRes.ok) {
        const errorText = await commitRes.text();
        throw new Error(`Failed to commit README.md to branch ${prBranch}: ${commitRes.statusText} (${errorText})`);
      }

      // d. Open Pull Request on GitHub
      const pullRes = await fetch(
        `https://api.github.com/repos/${owner}/${repo}/pulls`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            title: commitMessage,
            head: prBranch,
            base: branch,
            body: "This README was generated automatically with developer-focused precision using [ReadmeGen](https://github.com/sa/Readmegen)."
          })
        }
      );

      if (!pullRes.ok) {
        const errorText = await pullRes.text();
        // If pull request already exists, return that message instead of failing completely
        if (errorText.includes("A pull request already exists")) {
          // Find existing pulls
          const pullsRes = await fetch(
            `https://api.github.com/repos/${owner}/${repo}/pulls?head=${owner}:${prBranch}&base=${branch}`,
            { headers }
          );
          if (pullsRes.ok) {
            const pullsData = await pullsRes.json() as { html_url: string }[];
            if (pullsData.length > 0) {
              return {
                success: true,
                url: pullsData[0].html_url
              };
            }
          }
        }
        throw new Error(`Failed to open Pull Request from ${prBranch} into ${branch}: ${pullRes.statusText} (${errorText})`);
      }

      const prData = await pullRes.json() as { html_url: string };
      return {
        success: true,
        url: prData.html_url
      };
    }
  } catch (err: any) {
    const errMsg = err.message || "";
    const isAccessError = errMsg.includes("Forbidden") || 
                          errMsg.includes("Resource not accessible") || 
                          errMsg.includes("403") || 
                          errMsg.includes("404");
    if (isAccessError) {
      console.warn(`[GitPush] Target operations failed with authorization error: ${errMsg}. Automatically falling back to Fork & PR pipeline...`);
      const fallbackPrBranch = inputPrBranch || `docs-readme-patch`;
      return await createForkAndPR(owner, repo, branch, token, readmeContent, commitMessage, fallbackPrBranch);
    }
    throw err;
  }
}
