// Connects Rewards & Points Redemption pages to the backend via window.TripleG1D_API

export async function getRewards() {
    return await window.TripleG1D_API.getRewards();
}

export async function redeemReward(rewardItemId) {
    return await window.TripleG1D_API.redeemReward(rewardItemId);
}

export async function createRewardItem(data) {
    return await window.TripleG1D_API.createRewardItem(data);
}

export async function updateRewardItem(id, data) {
    return await window.TripleG1D_API.updateRewardItem(id, data);
}

export async function deleteRewardItem(id) {
    return await window.TripleG1D_API.deleteRewardItem(id);
}

export async function grantReward(data) {
    return await window.TripleG1D_API.grantReward(data);
}
