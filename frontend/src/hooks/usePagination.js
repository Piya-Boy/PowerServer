import { useState, useCallback, useMemo } from 'react';

/**
 * Custom hook for pagination state management.
 * 
 * @param {Object} options
 * @param {number} options.initialPage - Starting page (default: 1)
 * @param {number} options.initialPageSize - Items per page (default: 25)
 * @param {number} options.total - Total number of items
 * @returns {Object} Pagination state and controls
 */
const usePagination = ({ initialPage = 1, initialPageSize = 25, total = 0 } = {}) => {
    const [page, setPage] = useState(initialPage);
    const [pageSize, setPageSize] = useState(initialPageSize);

    const totalPages = useMemo(() => Math.max(1, Math.ceil(total / pageSize)), [total, pageSize]);

    const goToPage = useCallback((newPage) => {
        setPage(Math.max(1, Math.min(newPage, totalPages)));
    }, [totalPages]);

    const nextPage = useCallback(() => {
        goToPage(page + 1);
    }, [page, goToPage]);

    const prevPage = useCallback(() => {
        goToPage(page - 1);
    }, [page, goToPage]);

    const changePageSize = useCallback((newSize) => {
        setPageSize(newSize);
        setPage(1); // Reset to first page
    }, []);

    // API query parameters
    const queryParams = useMemo(() => ({
        page,
        per_page: pageSize,
    }), [page, pageSize]);

    // Data slice info
    const sliceInfo = useMemo(() => {
        const start = (page - 1) * pageSize;
        const end = Math.min(start + pageSize, total);
        return { start, end };
    }, [page, pageSize, total]);

    return {
        page,
        pageSize,
        total,
        totalPages,
        goToPage,
        nextPage,
        prevPage,
        changePageSize,
        queryParams,
        sliceInfo,
        hasNext: page < totalPages,
        hasPrev: page > 1,
    };
};

export default usePagination;
