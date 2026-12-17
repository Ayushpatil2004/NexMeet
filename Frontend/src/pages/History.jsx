import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import SearchIcon from '@mui/icons-material/Search';
import FilterAltOutlinedIcon from '@mui/icons-material/FilterAltOutlined';
import VideocamOutlinedIcon from '@mui/icons-material/VideocamOutlined';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import CheckIcon from '@mui/icons-material/Check';
import RestoreIcon from '@mui/icons-material/Restore';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlineOutlined';
import { AuthContext } from '../contexts/AuthContext';
import withAuth from '../utils/withAuth';
import '../styles/history.css';

const formatDate = (dateString) => {
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    });
};

const History = () => {
    const { getHistoryOfUser, deleteFromUserHistory, handleLogout } = useContext(AuthContext);
    const routeTo = useNavigate();

    const [meetings, setMeetings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [copiedId, setCopiedId] = useState(null);
    const [deletingId, setDeletingId] = useState(null);

    const fetchHistory = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const history = await getHistoryOfUser();
            setMeetings(Array.isArray(history) ? [...history].reverse() : []);
        } catch (err) {
            if (err?.response?.status === 401) {
                handleLogout('/auth');
                return;
            }
            setError(err?.response?.data?.message || 'Failed to load meeting history.');
        } finally {
            setLoading(false);
        }
    }, [getHistoryOfUser, handleLogout]);

    useEffect(() => {
        fetchHistory();
    }, [fetchHistory]);

    const filteredMeetings = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return meetings;
        return meetings.filter((m) =>
            String(m.meeting_code || '').toLowerCase().includes(q)
        );
    }, [meetings, searchQuery]);

    const handleCopyLink = async (meetingCode, key) => {
        const inviteUrl = `${window.location.origin}/${meetingCode}`;
        try {
            await navigator.clipboard.writeText(inviteUrl);
            setCopiedId(key);
            setTimeout(() => {
                setCopiedId((prev) => (prev === key ? null : prev));
            }, 2000);
        } catch {
            setCopiedId(null);
        }
    };

    const handleDeleteHistory = async (meetingId) => {
        if (!meetingId) return;
        setError('');
        setDeletingId(meetingId);
        try {
            await deleteFromUserHistory(meetingId);
            setMeetings((prev) => prev.filter((item) => item._id !== meetingId));
        } catch (err) {
            if (err?.response?.status === 401) {
                handleLogout('/auth');
                return;
            }
            setError(err?.response?.data?.message || 'Failed to delete history entry.');
        } finally {
            setDeletingId(null);
        }
    };

    return (
        <div className="historyPage">
            <header className="historyNav">
                <div className="historyBrand" onClick={() => routeTo('/home')}>
                    <img src="/logo_sm.png" alt="NexMeet logo" />
                    <span className="historyBrandText">
                        Nex<span>Meet</span>
                    </span>
                </div>

                <div className="historyNavRight">
                    <button
                        type="button"
                        className="historyNavBtn"
                        onClick={() => routeTo('/home')}
                    >
                        <ArrowBackRoundedIcon fontSize="small" />
                        <span className="historyNavBtnText">Back to Home</span>
                    </button>
                    <button
                        type="button"
                        className="historyNavBtn historyLogoutBtn"
                        onClick={() => handleLogout('/auth')}
                    >
                        <LogoutOutlinedIcon fontSize="small" />
                        <span className="historyNavBtnText">Logout</span>
                    </button>
                </div>
            </header>

            <main className="historyMain">
                <div className="historyHeader">
                    <div>
                        <div className="historyTitleRow">
                            <h1>Meeting history</h1>
                            {!loading ? (
                                <span className="historyCountBadge">
                                    {meetings.length} {meetings.length === 1 ? 'meeting' : 'meetings'}
                                </span>
                            ) : null}
                        </div>
                        <p className="historySubtitle">
                            Review past rooms and rejoin or copy an invite link anytime.
                        </p>
                    </div>

                    {meetings.length > 0 ? (
                        <div className="historySearchWrap">
                            <span className="historySearchIcon" aria-hidden="true">
                                <FilterAltOutlinedIcon fontSize="small" />
                            </span>
                            <input
                                type="text"
                                className="historySearchInput"
                                placeholder="Filter by meeting code..."
                                aria-label="Filter by meeting code"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>
                    ) : null}
                </div>

                {error ? (
                    <div className="historyErrorBanner">
                        <span>{error}</span>
                        <button type="button" className="historyRetryBtn" onClick={fetchHistory}>
                            Retry
                        </button>
                    </div>
                ) : null}

                {loading ? (
                    <div className="historyGrid">
                        <div className="historySkeleton" />
                        <div className="historySkeleton" />
                        <div className="historySkeleton" />
                    </div>
                ) : filteredMeetings.length > 0 ? (
                    <div className="historyGrid">
                        {filteredMeetings.map((meeting, i) => {
                            const itemKey = meeting._id || `${meeting.meeting_code}-${i}`;
                            const isCopied = copiedId === itemKey;
                            return (
                                <article key={itemKey} className="historyCard">
                                    <div className="historyCardTop">
                                        <div className="historyCardIcon" aria-hidden="true">
                                            <VideocamOutlinedIcon fontSize="small" />
                                        </div>
                                        <div className="historyCardInfo">
                                            <div className="historyCardCode">{meeting.meeting_code}</div>
                                            <div className="historyCardDate">
                                                <CalendarTodayOutlinedIcon sx={{ fontSize: 14 }} />
                                                <span>{formatDate(meeting.date)}</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="historyCardActions">
                                        <button
                                            type="button"
                                            className="historyDeleteBtn"
                                            onClick={() => handleDeleteHistory(meeting._id)}
                                            disabled={!meeting._id || deletingId === meeting._id}
                                            aria-label={`Delete ${meeting.meeting_code} from history`}
                                            title="Remove from history"
                                        >
                                            <DeleteOutlineIcon fontSize="small" />
                                        </button>
                                        <div className="historyCardActionGroup">
                                            <button
                                                type="button"
                                                className="historyCopyBtn"
                                                onClick={() => handleCopyLink(meeting.meeting_code, itemKey)}
                                            >
                                                {isCopied ? <CheckIcon fontSize="small" /> : <ContentCopyIcon fontSize="small" />}
                                                <span>{isCopied ? 'Copied' : 'Copy link'}</span>
                                            </button>
                                            <button
                                                type="button"
                                                className="historyRejoinBtn"
                                                onClick={() => routeTo(`/${meeting.meeting_code}`)}
                                            >
                                                Rejoin
                                            </button>
                                        </div>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                ) : meetings.length > 0 ? (
                    <div className="historyEmptyCard">
                        <div className="historyEmptyIcon" aria-hidden="true">
                            <SearchIcon />
                        </div>
                        <h2>No matching meetings</h2>
                        <p>No rooms matched &ldquo;{searchQuery}&rdquo;. Try another meeting code.</p>
                        <button
                            type="button"
                            className="historyEmptyBtn"
                            onClick={() => setSearchQuery('')}
                        >
                            Clear filter
                        </button>
                    </div>
                ) : (
                    <div className="historyEmptyCard">
                        <div className="historyEmptyIcon" aria-hidden="true">
                            <RestoreIcon />
                        </div>
                        <h2>No past meetings yet</h2>
                        <p>Meetings you start or join from Home will show up here for quick access.</p>
                        <button
                            type="button"
                            className="historyEmptyBtn"
                            onClick={() => routeTo('/home')}
                        >
                            Go to Home
                        </button>
                    </div>
                )}
            </main>
        </div>
    );
};

export default withAuth(History);
