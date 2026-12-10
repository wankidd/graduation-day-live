use anchor_lang::prelude::*;

declare_id!("GradDay11111111111111111111111111111111111");

#[program]
pub mod graduation_day {
    use super::*;

    pub fn initialize(ctx: Context<Initialize>, authority: Pubkey) -> Result<()> {
        let config = &mut ctx.accounts.config;
        config.authority = authority;
        config.round_counter = 0;
        config.bump = ctx.bumps.config;
        Ok(())
    }

    pub fn create_round(
        ctx: Context<CreateRound>,
        kind: u8,
        threshold_bps: u16,
        baseline_hash: [u8; 32],
        closes_at: i64,
        resolves_at: i64,
        token: Pubkey,
        pool: Pubkey,
    ) -> Result<()> {
        require!(kind <= 2, GdlError::InvalidParams);
        require!(threshold_bps <= 10_000, GdlError::InvalidParams);
        let now = Clock::get()?.unix_timestamp;
        require!(closes_at > now, GdlError::InvalidParams);
        require!(resolves_at > closes_at, GdlError::InvalidParams);
        let config = &mut ctx.accounts.config;
        let round = &mut ctx.accounts.round;
        round.round_id = config.round_counter;
        round.token = token;
        round.pool = pool;
        round.kind = kind;
        round.threshold_bps = threshold_bps;
        round.baseline_hash = baseline_hash;
        round.closes_at = closes_at;
        round.resolves_at = resolves_at;
        round.yes_count = 0;
        round.no_count = 0;
        round.outcome = 0;
        round.snapshot_hash = [0u8; 32];
        round.settled_at = 0;
        round.bump = ctx.bumps.round;
        config.round_counter = config.round_counter.checked_add(1).ok_or(GdlError::InvalidParams)?;
        Ok(())
    }

    pub fn cast_vote(ctx: Context<CastVote>, choice: bool) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let round = &mut ctx.accounts.round;
        require!(now < round.closes_at, GdlError::VotingClosed);
        require!(round.outcome == 0, GdlError::AlreadySettled);
        let vote = &mut ctx.accounts.vote;
        vote.round = round.key();
        vote.voter = ctx.accounts.voter.key();
        vote.choice = choice;
        vote.claimed = false;
        vote.bump = ctx.bumps.vote;
        if choice {
            round.yes_count = round.yes_count.checked_add(1).ok_or(GdlError::InvalidParams)?;
        } else {
            round.no_count = round.no_count.checked_add(1).ok_or(GdlError::InvalidParams)?;
        }
        Ok(())
    }

    pub fn settle_round(ctx: Context<SettleRound>, outcome: u8, snapshot_hash: [u8; 32]) -> Result<()> {
        require!(matches!(outcome, 1 | 2 | 3), GdlError::InvalidParams);
        let now = Clock::get()?.unix_timestamp;
        let round = &mut ctx.accounts.round;
        require!(now >= round.resolves_at, GdlError::TooEarlyToSettle);
        require!(round.outcome == 0, GdlError::AlreadySettled);
        round.outcome = outcome;
        round.snapshot_hash = snapshot_hash;
        round.settled_at = now;
        emit!(RoundSettled {
            round_id: round.round_id,
            outcome,
            snapshot_hash,
        });
        Ok(())
    }

    pub fn claim_points(ctx: Context<ClaimPoints>) -> Result<()> {
        let round = &ctx.accounts.round;
        let vote = &mut ctx.accounts.vote;
        require!(round.outcome != 0, GdlError::NotSettled);
        require!(!vote.claimed, GdlError::AlreadyClaimed);
        let score = &mut ctx.accounts.player_score;
        if score.owner == Pubkey::default() {
            score.owner = ctx.accounts.voter.key();
            score.bump = ctx.bumps.player_score;
        }
        score.points = score.points.checked_add(10).ok_or(GdlError::InvalidParams)?;
        score.rounds_played = score.rounds_played.checked_add(1).ok_or(GdlError::InvalidParams)?;
        if round.outcome != 3 {
            let won = (vote.choice && round.outcome == 1) || (!vote.choice && round.outcome == 2);
            if won {
                score.points = score.points.checked_add(100).ok_or(GdlError::InvalidParams)?;
                score.rounds_won = score.rounds_won.checked_add(1).ok_or(GdlError::InvalidParams)?;
            }
        }
        vote.claimed = true;
        Ok(())
    }
}

#[event]
pub struct RoundSettled {
    pub round_id: u64,
    pub outcome: u8,
    pub snapshot_hash: [u8; 32],
}

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(init, payer = payer, space = 8 + 32 + 8 + 1, seeds = [b"config"], bump)]
    pub config: Account<'info, Config>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct CreateRound<'info> {
    pub authority: Signer<'info>,
    #[account(mut, seeds = [b"config"], bump = config.bump, has_one = authority @ GdlError::NotAuthority)]
    pub config: Account<'info, Config>,
    #[account(init, payer = authority, space = 8 + Round::SIZE, seeds = [b"round", config.round_counter.to_le_bytes().as_ref()], bump)]
    pub round: Account<'info, Round>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct CastVote<'info> {
    #[account(mut)]
    pub voter: Signer<'info>,
    #[account(mut, seeds = [b"round", round.round_id.to_le_bytes().as_ref()], bump = round.bump)]
    pub round: Account<'info, Round>,
    #[account(init, payer = voter, space = 8 + 32 + 32 + 1 + 1 + 1, seeds = [b"vote", round.key().as_ref(), voter.key().as_ref()], bump)]
    pub vote: Account<'info, Vote>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct SettleRound<'info> {
    pub authority: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump, has_one = authority @ GdlError::NotAuthority)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"round", round.round_id.to_le_bytes().as_ref()], bump = round.bump)]
    pub round: Account<'info, Round>,
}

#[derive(Accounts)]
pub struct ClaimPoints<'info> {
    pub voter: Signer<'info>,
    #[account(seeds = [b"round", round.round_id.to_le_bytes().as_ref()], bump = round.bump)]
    pub round: Account<'info, Round>,
    #[account(mut, seeds = [b"vote", round.key().as_ref(), voter.key().as_ref()], bump = vote.bump, has_one = voter)]
    pub vote: Account<'info, Vote>,
    #[account(init_if_needed, payer = voter, space = 8 + 32 + 8 + 4 + 4 + 1, seeds = [b"score", voter.key().as_ref()], bump)]
    pub player_score: Account<'info, PlayerScore>,
    pub system_program: Program<'info, System>,
}

#[account]
pub struct Config {
    pub authority: Pubkey,
    pub round_counter: u64,
    pub bump: u8,
}

#[account]
pub struct Round {
    pub round_id: u64,
    pub token: Pubkey,
    pub pool: Pubkey,
    pub kind: u8,
    pub threshold_bps: u16,
    pub baseline_hash: [u8; 32],
    pub closes_at: i64,
    pub resolves_at: i64,
    pub yes_count: u32,
    pub no_count: u32,
    pub outcome: u8,
    pub snapshot_hash: [u8; 32],
    pub settled_at: i64,
    pub bump: u8,
}

impl Round {
    pub const SIZE: usize = 8 + 32 + 32 + 1 + 2 + 32 + 8 + 8 + 4 + 4 + 1 + 32 + 8 + 1;
}

#[account]
pub struct Vote {
    pub round: Pubkey,
    pub voter: Pubkey,
    pub choice: bool,
    pub claimed: bool,
    pub bump: u8,
}

#[account]
pub struct PlayerScore {
    pub owner: Pubkey,
    pub points: u64,
    pub rounds_played: u32,
    pub rounds_won: u32,
    pub bump: u8,
}

#[error_code]
pub enum GdlError {
    #[msg("Voting is closed")]
    VotingClosed,
    #[msg("Round already settled")]
    AlreadySettled,
    #[msg("Too early to settle")]
    TooEarlyToSettle,
    #[msg("Not authority")]
    NotAuthority,
    #[msg("Already claimed")]
    AlreadyClaimed,
    #[msg("Round not settled")]
    NotSettled,
    #[msg("Invalid params")]
    InvalidParams,
}
