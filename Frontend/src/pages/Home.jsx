import React, { useCallback, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import VideoCallOutlinedIcon from '@mui/icons-material/VideoCallOutlined';
import KeyboardOutlinedIcon from '@mui/icons-material/KeyboardOutlined';
import RestoreIcon from '@mui/icons-material/Restore';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import CheckIcon from '@mui/icons-material/Check';
import withAuth from '../utils/withAuth';
import { AuthContext } from '../contexts/AuthContext';
import '../styles/home.css';

const generateRoomCode = () => {
    const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
    const segment = (len) =>
        Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    return `${segment(3)}-${segment(4)}-${segment(3)}`;
};

const extractMeetingCode = (rawInput) => {
    const trimmed = rawInput.trim();
    if (!trimmed) return '';
    try {
        if (/^https?:\/\//i.test(trimmed)) {
            const parsed = new URL(trimmed);
            const parts = parsed.pathname.split('/').filter(Boolean);
            return parts[parts.length - 1] || '';
        }
    } catch {
        // Fallback to raw trimmed string when not a valid URL
    }
    return trimmed.replace(/^\/+/, '');
};

const formatDateTime = (date) =>
    date.toLocaleString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        weekday: 'short',
        month: 'short',
        day: 'numeric',
    });

const formatShortDate = (dateString) => {
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
};

function HomeComponent() {
    const navigate = useNavigate();
    const { addToUserHistory, getHistoryOfUser, handleLogout } = useContext(AuthContext);

    const [meetingCode, setMeetingCode] = useState('');
    const [error, setError] = useState('');
    const [isJoining, setIsJoining] = useState(false);
    const [createdCode, setCreatedCode] = useState('');
    const [copied, setCopied] = useState(false);
    const [recentMeetings, setRecentMeetings] = useState([]);
    const [recentLoading, setRecentLoading] = useState(true);
    const [recentError, setRecentError] = useState('');
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), 30000);
        return () => clearInterval(timer);
    }, []);

    const loadRecent = useCallback(async () => {
        setRecentLoading(true);
        setRecentError('');
        try {
            const history = await getHistoryOfUser();
            if (Array.isArray(history)) {
                setRecentMeetings(history.slice(-3).reverse());
            } else {
                setRecentMeetings([]);
            }
        } catch (err) {
            if (err?.response?.status === 401) {
                handleLogout('/auth');
                return;
            }
            setRecentError(err?.response?.data?.message || 'Could not load recent meetings.');
        } finally {
            setRecentLoading(false);
        }
    }, [getHistoryOfUser, handleLogout]);

    useEffect(() => {
        loadRecent();
    }, [loadRecent]);

    const joinMeetingByCode = async (rawCode) => {
        const code = extractMeetingCode(rawCode);
        if (!code) {
            setError('Please enter a meeting code');
            return;
        }

        setError('');
        setIsJoining(true);
        try {
            await addToUserHistory(code);
            navigate(`/${code}`, { state: { historyRecorded: true } });
        } catch (err) {
            if (err?.response?.status === 401) {
                handleLogout('/auth');
                return;
            }
            setError(err?.response?.data?.message || 'Unable to join meeting. Please try again.');
        } finally {
            setIsJoining(false);
        }
    };

    const handleJoinSubmit = async (e) => {
        e.preventDefault();
        await joinMeetingByCode(meetingCode);
    };

    const handleCreateMeeting = () => {
        const code = generateRoomCode();
        setCreatedCode(code);
        setCopied(false);
        setError('');
    };

    const handleCopyCode = async () => {
        if (!createdCode) return;
        const inviteUrl = `${window.location.origin}/${createdCode}`;
        try {
            await navigator.clipboard.writeText(inviteUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            setCopied(false);
        }
    };

    return (
        <div className="homePage">
            <header className="homeNav">
                <div className="homeBrand" onClick={() => navigate('/home')}>
                    <img src="/logo_sm.png" alt="NexMeet logo" />
                    <span className="homeBrandText">
                        Nex<span>Meet</span>
                    </span>
                </div>

                <div className="homeNavRight">
                    <span className="homeClock">{formatDateTime(now)}</span>
                    <button
                        type="button"
                        className="homeNavBtn"
                        onClick={() => navigate('/history')}
                    >
                        <RestoreIcon fontSize="small" />
                        <span className="homeNavBtnText">History</span>
                    </button>
                    <button
                        type="button"
                        className="homeNavBtn homeLogoutBtn"
                        onClick={() => handleLogout('/auth')}
                    >
                        <LogoutOutlinedIcon fontSize="small" />
                        <span className="homeNavBtnText">Logout</span>
                    </button>
                </div>
            </header>

            <main className="homeMain">
                <section className="homeLeft">
                    <h1 className="homeTitle">
                        Video calls and meetings <span className="homeTitleAccent"><br />for everyone</span>
                    </h1>
                    <p className="homeSubtitle">
                        Start a new room in one click or enter an existing meeting code to connect right from your browser.
                    </p>

                    <div className="homeActions">
                        <button
                            type="button"
                            className="homeNewMeetingBtn"
                            onClick={handleCreateMeeting}
                            disabled={isJoining}
                        >
                            <VideoCallOutlinedIcon fontSize="small" />
                            <span>New meeting</span>
                        </button>

                        <form className="homeJoinForm" onSubmit={handleJoinSubmit}>
                            <div className="homeCodeInputWrap">
                                <span className="homeCodeIcon" aria-hidden="true">
                                    <KeyboardOutlinedIcon fontSize="small" />
                                </span>
                                <input
                                    type="text"
                                    className={`homeCodeInput ${error ? 'hasError' : ''}`}
                                    placeholder="Enter a code or link"
                                    aria-label="Meeting code or link"
                                    value={meetingCode}
                                    onChange={(e) => {
                                        setMeetingCode(e.target.value);
                                        if (error) setError('');
                                    }}
                                />
                            </div>
                            <button
                                type="submit"
                                className="homeJoinBtn"
                                disabled={!meetingCode.trim() || isJoining}
                            >
                                {isJoining ? 'Joining...' : 'Join'}
                            </button>
                        </form>
                    </div>

                    {error ? <p className="homeErrorText">{error}</p> : null}

                    {createdCode ? (
                        <div className="homeCreatedBox">
                            <div className="homeCreatedInfo">
                                <span className="homeCreatedLabel">Meeting ready</span>
                                <span className="homeCreatedCode">{createdCode}</span>
                            </div>
                            <div className="homeCreatedActions">
                                <button
                                    type="button"
                                    className="homeCopyBtn"
                                    onClick={handleCopyCode}
                                >
                                    {copied ? <CheckIcon fontSize="small" /> : <ContentCopyIcon fontSize="small" />}
                                    <span>{copied ? 'Copied' : 'Copy link'}</span>
                                </button>
                                <button
                                    type="button"
                                    className="homeStartNowBtn"
                                    onClick={() => joinMeetingByCode(createdCode)}
                                    disabled={isJoining}
                                >
                                    Join now
                                </button>
                            </div>
                        </div>
                    ) : null}

                    <div className="homeRecentSection">
                        <div className="homeRecentHeader">
                            <h3>Recent meetings</h3>
                            {recentLoading ? (
                            <p className="homeRecentEmpty">Loading recent meetings...</p>
                        ) : recentError ? (
                            <div className="homeRecentError">
                                <span>{recentError}</span>
                                <button type="button" className="homeRetryBtn" onClick={loadRecent}>
                                    Retry
                                </button>
                            </div>
                        ) : recentMeetings.length > 0 ? (
                                <button
                                    type="button"
                                    className="homeViewAllBtn"
                                    onClick={() => navigate('/history')}
                                >
                                    View all
                                </button>
                            ) : null}
                        </div>

                        {recentLoading ? (
                            <p className="homeRecentEmpty">Loading recent meetings...</p>
                        ) : recentError ? (
                            <div className="homeRecentError">
                                <span>{recentError}</span>
                                <button type="button" className="homeRetryBtn" onClick={loadRecent}>
                                    Retry
                                </button>
                            </div>
                        ) : recentMeetings.length > 0 ? (
                            <div className="homeRecentList">
                                {recentMeetings.map((meeting, idx) => (
                                    <div key={meeting._id || idx} className="homeRecentItem">
                                        <div className="homeRecentMeta">
                                            <span className="homeRecentCode">{meeting.meeting_code}</span>
                                            <span className="homeRecentDate">{formatShortDate(meeting.date)}</span>
                                        </div>
                                        <button
                                            type="button"
                                            className="homeRejoinBtn"
                                            onClick={() => joinMeetingByCode(meeting.meeting_code)}
                                        >
                                            Rejoin
                                        </button>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="homeRecentEmpty">
                                No recent meetings yet. Start or join a meeting above.
                            </p>
                        )}
                    </div>
                </section>

                <section className="homeRight">
                    <div className="homeStageCard">
                        <div className="homeStageVisual">
                            <span className="homeStageBadge">
                                <span className="homeStageDot" aria-hidden="true" />
                                Instant browser room
                            </span>
                            <img src="/logo3.png" alt="Video meeting illustration" />
                        </div>
                        <h2 className="homeStageTitle">Share a link to invite others</h2>
                        <p className="homeStageDesc">
                            Click New meeting to generate a room code anyone can join - no downloads required.
                        </p>
                    </div>
                </section>
            </main>
        </div>
    );
}

export default withAuth(HomeComponent);
